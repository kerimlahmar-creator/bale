"""The four kinds of change a scenario can make, in the shapes the website and the cross-check file use.

Countries are ISO three-letter codes. The other side of a duty or ban is a list of them, or "all". A duty can also
name "general": everyone pays it, but a supplier with a trade deal keeps its own lower rate.
"""


def duty(importers, exporters, percent, per_kg=0.0, rule="sum"):
    """A new duty (section 4): a share of the value, US$ per kg, and the rule for combining the two."""
    rate = {"percent": percent, "perKg": per_kg, "rule": rule}
    return {"kind": "duty", "importers": importers, "exporters": exporters, "duty": rate}


def ban(importers, exporters):
    """Importers stop buying (section 7)."""
    return {"kind": "ban", "importers": importers, "exporters": exporters}


def export_ban(exporters, importers):
    """Exporters stop selling (section 7)."""
    return {"kind": "exportBan", "exporters": exporters, "importers": importers}


def supply(exporters, factor):
    """Exporters give away more or less: 1.2 is 20% more (section 6)."""
    return {"kind": "supply", "exporters": exporters, "factor": factor}
