# src/solvers/simple_mst_solver.py
from typing import List, Union
import networkx as nx

from .base_mini_grid_solver import BaseMiniGridSolver
from ..utils.models import (Node, SolverInfo, SolverInputParams, )
from ..utils.registry import register_solver


@register_solver
class SimpleMSTSolver(BaseMiniGridSolver):
    """
    Very simple MST solver that:

    - Uses **only the original points** (no candidate poles)
    - Computes an undirected MST on all points
    - Orients edges away from the source (makes it a tree rooted at source)
    - Assigns all connections as "low voltage" (can be changed later)
    - No fragmentation, no pruning, no extra poles

    Good as a baseline / lower bound reference.

    Args:
        steinerize
    """

    solver_info = SolverInfo(
        label='Quick Baseline (MST)',
        summary='Baseline: the shortest total wire connecting every point.',
        how_it_works='Connects all terminals and the source with the minimum spanning tree, using only the points you provided. No extra poles are added, unless "steinerize" is on, which splits edges that are too long.',
        best_for='A quick first look, or a baseline to compare the other solvers against.',
        speed='Fastest',
        note='This solver does not follow the rule that terminals are sink nodes (end points), so wires may pass through a terminal to reach another one.',
    )

    def __init__(self, request):
        """Initialize the solver and load its Steinerization option.

        Args:
            request: Input data and configuration for the solve operation.
        """
        super().__init__(request)
        self.steinerize = request.params.get("steinerize", False)

    @staticmethod
    def get_input_params():
        """Return the parameters supported by the solver.

        Returns:
            The solver's input parameter definitions.
        """
        return [
            SolverInputParams(
                name="steinerize",
                type="bool",
                default="false",
                options=[True, False],
                description='Steinerize the graph edges',
            )
        ]

    def _solve(self) -> Union[nx.DiGraph, List[Node]]:
        """Construct a minimum spanning tree and optionally split long edges.

        Returns:
            The minimum spanning tree, optionally augmented with intermediate poles.
        """

        if len(self._pole_indices) > 0:
            DG = self.build_graph_from_nodes(self._nodes, directed=True)
            arbo_graph = self._minimum_spanning_arborescence_w_attrs(DG)
            mst = self.prune_dead_end_pole_branches(arbo_graph)

        else:
            graph = self.build_graph_from_nodes(self._nodes, include_terminals=True, directed=False)
            mst = nx.minimum_spanning_tree(graph, weight="weight")

        if self.steinerize:
            mst = self.split_long_edges_w_poles(mst)

        return mst
