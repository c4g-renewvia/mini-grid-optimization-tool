"""Check that the algorithms match a hand-tuned layout of the same site.

The manually adjusted layout is the reference. The algorithmic results must
cost no more than it does once its span-limit violation is priced in.
"""
import re
from pathlib import Path

import pytest
from pykml import parser

from mini_grid_solver.solvers.disk_based_steiner_solver import DiskBasedSteinerSolver
from mini_grid_solver.solvers.local_opt import LocalOptimization
from mini_grid_solver.utils.models import (
    Costs, Edge, LengthConstraints, LengthConstraintsBase, Node, SolverRequest,
)

DATA_DIR = Path(__file__).resolve().parents[1] / "test_data_sets"
NS = {"kml": "http://www.opengis.net/kml/2.2"}
COSTS = Costs(poleCost=1000.0, lowVoltageCostPerMeter=20.0, highVoltageCostPerMeter=40.0)
# Limits used when the stored layouts were produced.
CONSTRAINTS = LengthConstraints(
    low=LengthConstraintsBase(poleToPoleMaxLength=41, poleToTerminalMaxLength=50,
                              poleToTerminalMinLength=15),
    high=LengthConstraintsBase(poleToPoleMaxLength=41, poleToTerminalMaxLength=50,
                               poleToTerminalMinLength=15),
)
COST_TOLERANCE = 1.0


def load_layout(filename):
    """Parse nodes and directed lines from an exported mini-grid KML.

    Args:
        filename: KML file name inside the test data directory.

    Returns:
        tuple[list[Node], list[Edge]]: Network nodes and line edges.
    """
    with (DATA_DIR / filename).open(encoding="utf-8") as f:
        root = parser.parse(f).getroot()
    placemarks = root.xpath(".//kml:Placemark", namespaces=NS)

    nodes = []
    for pm in placemarks:
        if not hasattr(pm, "Point"):
            continue
        description = str(pm.description)
        node_type = re.search(r"Type:\s*(source|terminal|pole)\b", description)
        if node_type is None:
            continue
        index = int(re.search(r"Index:\s*(\d+)", description).group(1))
        lng, lat, *_ = str(pm.Point.coordinates).strip().split(",")
        nodes.append(Node(index=index, name=str(pm.name), lat=float(lat),
                          lng=float(lng), type=node_type.group(1)))
    nodes.sort(key=lambda n: n.index)
    by_coord = {(n.lng, n.lat): n for n in nodes}

    edges = []
    for pm in placemarks:
        if not hasattr(pm, "LineString"):
            continue
        ends = [tuple(map(float, c.split(",")[:2]))
                for c in str(pm.LineString.coordinates).split()]
        start, end = (by_coord[c] for c in ends)
        voltage = re.search(r"Voltage:\s*(low|high)\b", str(pm.description)).group(1)
        edges.append(Edge(
            start=start, end=end, voltage=voltage,
            lengthMeters=LocalOptimization.haversine_meters(
                start.lat, start.lng, end.lat, end.lng),
        ))
    return nodes, edges


def layout_cost(nodes, edges):
    """Return the cost of a layout, including poles its over-long spans still need.

    A span longer than the pole spacing limit needs intermediate poles. The
    manually adjusted layout has a 49 m source span that breaks the 41 m limit,
    so those poles are charged using the solver's own edge-weight rule.

    Args:
        nodes: Layout nodes.
        edges: Layout lines.

    Returns:
        float: Total cost in currency units.
    """
    pricer = LocalOptimization(request_for("LocalOptimization", nodes))
    wire = sum(
        pricer.calc_edge_weight(
            LocalOptimization.haversine_meters(e.start.lat, e.start.lng, e.end.lat, e.end.lng),
            to_terminal="terminal" in (e.start.type, e.end.type),
        )
        for e in edges
    )
    return sum(n.type == "pole" for n in nodes) * COSTS.poleCost + wire


def request_for(solver, nodes, edges=()):
    return SolverRequest(solver=solver, nodes=nodes, edges=list(edges), voltageLevel="low",
                         costs=COSTS, lengthConstraints=CONSTRAINTS, usePoles=True, debug=0)


@pytest.fixture(scope="module")
def manual_cost():
    return layout_cost(*load_layout("manual_compare_manually_adjusted.kml"))


@pytest.mark.parametrize("filename", [
    "manual_compare_manually_adjusted.kml",
    "manual_compare_solver_result.kml",
])
def test_local_optimization_reaches_manual_cost(filename, manual_cost):
    """Local optimization of any layout of this site must reach the manual cost."""
    nodes, edges = load_layout(filename)
    result = LocalOptimization(request_for("LocalOptimization", nodes, edges)).solve()
    cost = layout_cost(result.nodes, result.edges)
    assert cost <= manual_cost + COST_TOLERANCE, (
        f"local optimization of {filename} cost {cost:.2f} > manual {manual_cost:.2f}")


def test_local_optimization_never_worsens_input():
    """Local optimization must not return a layout costlier than its input."""
    for filename in ("manual_compare_manually_adjusted.kml", "manual_compare_solver_result.kml"):
        nodes, edges = load_layout(filename)
        before = layout_cost(nodes, edges)
        result = LocalOptimization(request_for("LocalOptimization", nodes, edges)).solve()
        assert layout_cost(result.nodes, result.edges) <= before + COST_TOLERANCE


def test_disk_solver_reaches_manual_cost(manual_cost):
    """The disk-based solver from raw terminals must reach the manual cost."""
    nodes, _ = load_layout("manual_compare_solver_result.kml")
    raw = [n for n in nodes if n.type in ("source", "terminal")]
    result = DiskBasedSteinerSolver(request_for("DiskBasedSteinerSolver", raw)).solve()
    cost = layout_cost(result.nodes, result.edges)
    assert cost <= manual_cost + COST_TOLERANCE, (
        f"disk solver cost {cost:.2f} > manual {manual_cost:.2f}")
