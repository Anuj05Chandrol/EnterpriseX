from statistics import median
from time import perf_counter
import json

from finance.main import Journal, Reconciliation, TaxRequest, reconcile, tax, validate


def main():
    journal = Journal(lines=[{"account": "1000", "debit": 960}, {"account": "4000", "credit": 960}])
    rates = [TaxRequest(subtotal=10000+i, basis_points=750) for i in range(10000)]
    matching = Reconciliation(expected={str(i): i for i in range(500)}, actual={str(i): i for i in range(500)})
    samples = []
    for _ in range(5):
        start = perf_counter()
        results = [tax(rate) for rate in rates]
        samples.append((perf_counter()-start)*1000)
    assert results[0]["tax"] == 750 and validate(journal)["balanced"]
    reconciliation = reconcile(matching)
    assert not reconciliation["differences"]
    print(json.dumps({"tax_operations_per_run": len(rates), "tax_median_ms": round(median(samples), 3),
                      "journal": validate(journal), "matched_references": len(matching.expected),
                      "sample_tax": results[0]}, indent=2))


if __name__ == "__main__":
    main()
