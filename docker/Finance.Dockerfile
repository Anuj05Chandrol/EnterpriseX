FROM python:3.11-slim
WORKDIR /workspace
COPY finance/requirements.txt finance/requirements.txt
RUN pip install --no-cache-dir -r finance/requirements.txt
COPY finance finance
USER 65534
CMD ["python","-m","uvicorn","finance.main:app","--host","0.0.0.0","--port","8000"]
