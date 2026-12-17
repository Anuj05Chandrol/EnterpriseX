import { createHash, randomBytes, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { pool, transaction, type Transaction } from './db';
import { passwordHash, verifyPassword } from './password';
import { requireThat } from './errors';

export type User = {id: string; email: string; role: string; scope: number; org: number; approval_limit: string};
const userColumns = 'u.id,u.email,u.role,u.scope,u.approval_limit,s.org';
const dummy = passwordHash('invalid-local-account');
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
function secret() {
  const key = process.env.JWT_SECRET;
  if (!key || key.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  return key;
}

async function issue(db: Transaction, user: User, id = randomUUID(), create = true) {
  const refreshToken = id + '.' + randomBytes(32).toString('base64url');
  if (create) {
    await db.query("INSERT INTO sessions VALUES ($1,$2,$3,now()+interval '7 days',false)", [id,user.id,digest(refreshToken)]);
  } else {
    await db.query('UPDATE sessions SET refresh_hash=$2 WHERE id=$1', [id,digest(refreshToken)]);
  }
  const accessToken = jwt.sign({sid:id, sub:user.id}, secret(), {algorithm:'HS256', audience:'enterprisex', expiresIn:'15m'});
  return {accessToken,refreshToken,user};
}

export async function login(email: string, password: string) {
  const user = (await pool.query('SELECT '+userColumns+',u.password FROM users u JOIN scopes s ON s.id=u.scope WHERE email=$1 AND active',[email.toLowerCase()])).rows[0];
  requireThat(verifyPassword(password,user?.password ?? dummy) && user,'Invalid credentials',401);
  const {password: _hash, ...publicUser} = user;
  return transaction(db => issue(db,publicUser));
}

export async function refresh(token: string) {
  const id = token.split('.')[0];
  requireThat(/^[a-f0-9-]{36}$/.test(id),'Invalid refresh token',401);
  const result = await transaction(async db => {
    const row = (await db.query('SELECT '+userColumns+',x.refresh_hash FROM sessions x JOIN users u ON u.id=x.user_id JOIN scopes s ON s.id=u.scope WHERE x.id=$1 AND NOT x.revoked AND x.expires>now() AND u.active FOR UPDATE OF x',[id])).rows[0];
    if (!row) return null;
    const {refresh_hash, ...user} = row;
    if (refresh_hash !== digest(token)) {
      await db.query('UPDATE sessions SET revoked=true WHERE id=$1',[id]);
      return null;
    }
    return issue(db,user,id as ReturnType<typeof randomUUID>,false);
  });
  requireThat(result,'Invalid refresh token',401);
  return result;
}

export async function authenticate(req: Request,res: Response,next: NextFunction) {
  let claims: jwt.JwtPayload;
  try {
    const token = req.get('Authorization')?.split(' ');
    if (token?.[0] !== 'Bearer') throw new Error('Missing token');
    claims = jwt.verify(token[1],secret(),{algorithms:['HS256'],audience:'enterprisex'}) as jwt.JwtPayload;
  } catch {
    res.status(401).json({error:'Authentication required',requestId:res.locals.requestId});
    return;
  }
  const user = (await pool.query('SELECT '+userColumns+' FROM sessions x JOIN users u ON u.id=x.user_id JOIN scopes s ON s.id=u.scope WHERE x.id=$1 AND u.id=$2 AND NOT x.revoked AND x.expires>now() AND u.active',[claims.sid,claims.sub])).rows[0];
  requireThat(user,'Session expired or revoked',401);
  res.locals.user=user;
  res.locals.session=claims.sid;
  next();
}

export function allow(user: User,...roles: string[]) {
  requireThat(user.role==='admin' || roles.includes(user.role),'Permission denied',403);
}
