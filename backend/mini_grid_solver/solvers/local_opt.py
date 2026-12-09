# src/solvers/simple_mst_solver.py
from typing import List, Union

import networkx as nx

from ..utils.models import Node
from .base_mini_grid_solver import BaseMiniGridSolver


class LocalOptimization(BaseMiniGridSolver):
    """
    Implements a solver for local optimization problems.

    This class is designed to perform local optimization on a given graph
    structure. It utilizes specific algorithms to process and manipulate
    the graph in order to achieve an optimized solution. The primary use
    case involves complex scenarios where local adjustments to a graph
    improve the overall solution quality.

    """

    def _solve(self) -> Union[nx.DiGraph, List[Node]]:
        """Build the directed input graph and apply post-solver optimization.

        Returns:
            The optimized directed graph.
        """
        graph = self.build_graph_from_nodes(self._nodes, self._edges, directed=True)
        # Client-supplied edge lengths may be stale after nodes were dragged.
        self._recompute_all_edges(graph)

        optimized = self._post_solver_opt(graph)

        # Re-route the tree around the moved nodes, then polish again.
        nodes = [Node(index=i, **d) for i, d in optimized.nodes(data=True)]
        rebuilt = self.build_graph_from_nodes(nodes, directed=True)
        rebuilt = self._minimum_spanning_arborescence_w_attrs(rebuilt)
        rebuilt = self._post_solver_opt(rebuilt)

        return min([graph, optimized, rebuilt], key=self._compute_total_cost)
