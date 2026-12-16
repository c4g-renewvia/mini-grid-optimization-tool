from typing import Union, List, Tuple

import matplotlib.pyplot as plt
import networkx as nx
import numpy as np
from matplotlib.patches import Ellipse

from .candidate_generation import CandidateGeneration
from ..utils.models import Node, SolverInfo, SolverRequest
from ..utils.registry import register_solver

METERS_PER_DEG_LAT = 111111.0


@register_solver
class SimpleAlgSteinerSolver(CandidateGeneration):
    """
    Construct a bounded-approximation network using terminal clusters and a backbone.

    The algorithm first greedily groups terminals around anchor terminals, subject
    to a maximum anchor radius and a bound on the cluster's minimum star cost.
    It connects one pole per cluster to its terminals, joins those poles to the
    source with a minimum spanning tree, then splits overlong edges to satisfy
    the solver's length constraints.
    """

    solver_info = SolverInfo(
        label='Simple Alg Solver',
        summary='One pole per cluster, joined to the source by a backbone.',
        how_it_works='Greedily groups terminals around anchor terminals, puts one pole in each cluster, links those poles to the source with a spanning tree, then splits any wire longer than the limit.',
        best_for='Predictable results with a guaranteed worst case: the cost is proven to be within 15x of the optimal cost.',
        speed='Moderate',
    )

    def __init__(self, request: SolverRequest):
        """Initialize the base algorithm solver and its pole-cost bound.

        Args:
            request: Input data and configuration for the solve operation.
        """
        super().__init__(request)
        self._pole_cost_beta = request.params.get('poleCost', 1000.0) if hasattr(request, 'params') and request.params else 1000.0

    @staticmethod
    def get_input_params():
        """Return the parameters supported by the solver.

        Returns:
            An empty list because this solver exposes no additional parameters.
        """
        return []

    def _plot_cluster_cover(
        self,
        term_coords: np.ndarray,
        disk_center_pole_coords: np.ndarray,
        R: float,
        title: str
    ) -> None:
        """Plot terminal locations, disk centers, and their coverage radii.

        Args:
            term_coords: Coordinates of the terminals to display.
            disk_center_pole_coords: Coordinates of the selected disk centers.
            R: Coverage radius in meters.
            title: Plot title.
        """
        fig, ax = plt.subplots(figsize=(11, 9))
        ax.set_title(title)
        ax.set_xlabel("Longitude")
        ax.set_ylabel("Latitude")
        ax.set_aspect("equal")

        ax.scatter(
            term_coords[:, 1],
            term_coords[:, 0],
            c="red",
            s=90,
            marker="o",
            edgecolors="darkred",
            linewidth=1,
            label=f"Terminals ({len(term_coords)})",
        )

        if len(disk_center_pole_coords) > 0:
            ax.scatter(
                disk_center_pole_coords[:, 1],
                disk_center_pole_coords[:, 0],
                c="blue",
                s=180,
                marker="*",
                edgecolors="black",
                linewidth=1.5,
                label=f"Disk Centers ({len(disk_center_pole_coords)})",
            )

            avg_lat = float(np.mean(term_coords[:, 0])) if len(term_coords) > 0 else 45.0
            meters_per_deg_lon = METERS_PER_DEG_LAT * np.cos(np.radians(avg_lat))
            r_lat_deg = R / METERS_PER_DEG_LAT
            r_lon_deg = R / meters_per_deg_lon

            for center in disk_center_pole_coords:
                ellipse = Ellipse(
                    xy=(center[1], center[0]),
                    width=2 * r_lon_deg,
                    height=2 * r_lat_deg,
                    fill=False,
                    color="blue",
                    alpha=0.25,
                    linewidth=2,
                    linestyle="--",
                )
                ax.add_patch(ellipse)

        ax.grid(True, alpha=0.3)
        plt.legend()
        plt.tight_layout()
        plt.show()
        plt.close(fig)

    def _generate_greedy_clusters(self, coords: np.ndarray, term_indices: List[int], R: float) -> List[
        Tuple[np.ndarray, List[int]]]:
        """Greedily form terminal clusters using radius and minimum-star bounds.

        Each cluster starts at the lowest-index unassigned terminal. Remaining
        terminals are considered nearest-first and admitted only while they are
        within ``R`` of that anchor and the cluster's minimum possible star
        length does not exceed ``_pole_cost_beta``. The first candidate that
        violates either bound is left for a subsequent cluster.

        Args:
            coords: Coordinates indexed by the solver's node indices.
            term_indices: Indices of terminal nodes to cluster.
            R: Maximum cluster radius in meters.

        Returns:
            Clusters as ``(anchor coordinate, terminal indices)`` pairs.
        """
        remaining_term_indices = set(term_indices)
        disk_center_clusters = []

        while remaining_term_indices:
            anchor_term_idx = min(remaining_term_indices)
            remaining_term_indices.remove(anchor_term_idx)
            anchor_term_coord = coords[anchor_term_idx]
            cluster_term_indices = [anchor_term_idx]
            star_lengths = np.zeros(1)

            if remaining_term_indices:
                other_term_indices = sorted(remaining_term_indices)
                other_term_coords = coords[other_term_indices]

                # Vectorized haversine distance array
                term_distances = self.haversine_vec(np.array([anchor_term_coord]), other_term_coords).flatten()
                sorted_indices = np.argsort(term_distances, kind="stable")

                for i in sorted_indices:
                    candidate_term_idx = other_term_indices[i]
                    candidate_distance = term_distances[i]

                    if candidate_distance > R:
                        break

                    distances_to_cluster = self.haversine_vec(
                        coords[[candidate_term_idx]], coords[cluster_term_indices]
                    ).flatten()
                    tentative_star_lengths = np.append(
                        star_lengths + distances_to_cluster,
                        distances_to_cluster.sum(),
                    )
                    if tentative_star_lengths.min() > self._pole_cost_beta:
                        break

                    cluster_term_indices.append(candidate_term_idx)
                    star_lengths = tentative_star_lengths
                    remaining_term_indices.remove(candidate_term_idx)

            disk_center_pole_coord = anchor_term_coord.copy()
            disk_center_clusters.append((disk_center_pole_coord, cluster_term_indices))

            if self.request.debug >= 2:
                selected_centers = np.array([cluster[0] for cluster in disk_center_clusters], dtype=float)
                self._plot_cluster_cover(
                    term_coords=coords[term_indices],
                    disk_center_pole_coords=selected_centers,
                    R=R,
                    title=f"Base Alg Cluster Cover - Step {len(disk_center_clusters)}",
                )

        if self.request.debug >= 2:
            final_centers = np.array([cluster[0] for cluster in disk_center_clusters], dtype=float)
            self._plot_cluster_cover(
                term_coords=coords[term_indices],
                disk_center_pole_coords=final_centers,
                R=R,
                title=f"FINAL Base Alg Cluster Cover - {len(final_centers)} centers",
            )

        return disk_center_clusters

    def _build_star_graph(self,
                          disk_center_clusters: List[Tuple[np.ndarray, List[int]]],
                          coords: np.ndarray,
                          term_indices: List[int],
                          source_idx: int) -> Tuple[nx.DiGraph, List[int]]:
        """Create one pole per cluster and connect it outward to its terminals.

        Each pole is placed at its cluster's anchor coordinate, so the anchor
        terminal may have a zero-length edge. The source and all terminals are
        also included as graph nodes; backbone edges are added separately.

        Args:
            disk_center_clusters: Center coordinates paired with their terminal indices.
            coords: Coordinates indexed by the solver's node indices.
            term_indices: Indices of terminal nodes to add to the graph.
            source_idx: Index of the source node.

        Returns:
            The directed star graph and the IDs assigned to its disk-center poles.
        """
        best_graph = nx.DiGraph()

        # Initialize source and terminals
        best_graph.add_node(source_idx, name=self._names[source_idx], type="source", lat=coords[source_idx][0],
                            lng=coords[source_idx][1])
        for t_idx in term_indices:
            best_graph.add_node(t_idx, name=self._names[t_idx], type="terminal", lat=coords[t_idx][0], lng=coords[t_idx][1])

        disk_center_pole_start_idx = max(best_graph.nodes) + 1 if best_graph.nodes else 0
        disk_center_pole_node_ids = []

        for i, (disk_center_pole_coord, cluster_term_indices) in enumerate(disk_center_clusters):
            disk_center_pole_node_id = disk_center_pole_start_idx + i
            disk_center_pole_node_ids.append(disk_center_pole_node_id)
            best_graph.add_node(
                disk_center_pole_node_id,
                name=f"DiskCenterPole {i + 1}",
                type="pole",
                lat=disk_center_pole_coord[0],
                lng=disk_center_pole_coord[1]
            )

            for term_idx in cluster_term_indices:
                dist = self.haversine_meters(
                    disk_center_pole_coord[0],
                    disk_center_pole_coord[1],
                    coords[term_idx][0],
                    coords[term_idx][1]
                )
                weight = self.calc_edge_weight(dist, to_terminal=True)
                best_graph.add_edge(
                    disk_center_pole_node_id,
                    term_idx,
                    weight=weight,
                    length=dist,
                    voltage=self.request.voltageLevel
                )

        return best_graph, disk_center_pole_node_ids

    def _connect_backbone(self, best_graph: nx.DiGraph, disk_center_pole_node_ids: List[int], coords: np.ndarray,
                          source_idx: int) -> nx.DiGraph:
        """Join the source and cluster poles with an outward-directed MST.

        A complete weighted graph over the source and cluster poles is reduced
        to a minimum spanning tree. Its edges are then oriented away from the
        source, yielding a rooted backbone for the terminal stars.

        Args:
            best_graph: Graph containing the source and disk-center poles.
            disk_center_pole_node_ids: Node IDs for the disk-center poles.
            coords: Coordinates indexed by the solver's node indices.
            source_idx: Index of the source node.

        Returns:
            The graph with the directed backbone edges added.
        """
        backbone_node_ids = [source_idx] + disk_center_pole_node_ids
        backbone_graph = nx.Graph()

        for node_id in backbone_node_ids:
            node_data = best_graph.nodes[node_id]
            backbone_graph.add_node(node_id, **node_data)

        # Build complete weighted graph over source + poles using original node IDs.
        for i in range(len(backbone_node_ids)):
            node_i = backbone_node_ids[i]
            lat_i = best_graph.nodes[node_i]["lat"]
            lng_i = best_graph.nodes[node_i]["lng"]
            for j in range(i + 1, len(backbone_node_ids)):
                node_j = backbone_node_ids[j]
                lat_j = best_graph.nodes[node_j]["lat"]
                lng_j = best_graph.nodes[node_j]["lng"]
                dist = self.haversine_meters(lat_i, lng_i, lat_j, lng_j)
                weight = self.calc_edge_weight(dist)
                backbone_graph.add_edge(
                    node_i,
                    node_j,
                    weight=weight,
                    length=dist,
                    voltage=self.request.voltageLevel,
                )

        backbone_mst = nx.minimum_spanning_tree(backbone_graph, weight='weight')

        # Force directed arborescence outward from source
        for u, v in nx.bfs_edges(backbone_mst, source=source_idx):
            edge_data = backbone_mst[u][v]
            best_graph.add_edge(u, v, **edge_data)

        return best_graph

    def _solve(self) -> Union[nx.Graph, nx.DiGraph]:
        """Build the bounded solution from terminal clusters and their backbone.

        Returns:
            The directed graph containing the star connections and backbone.
        """
        coords = self._coords
        term_indices = self._terminal_indices
        source_idx = self._source_idx
        R = self.get_max_pole_to_term()

        # Step 1: Greedy Procedure
        if self.request.debug >= 1:
            print(f"Step 1: Cluster cover with R={R:.1f}m for {len(term_indices)} terminals")
        disk_center_clusters = self._generate_greedy_clusters(coords, term_indices, R)

        # Step 2 & 3: Topology Construction (Star Edges + Backbone)
        if self.request.debug >= 1:
            print("Step 2: Build star graph from cluster disk centers")
        best_graph, disk_center_pole_node_ids = self._build_star_graph(
            disk_center_clusters,
            coords,
            term_indices,
            source_idx
        )
        if self.request.debug >= 2:
            self._plot_current_graph(best_graph, title="Base Alg solver - star graph")

        if self.request.debug >= 1:
            print("Step 3: Connect backbone from source through disk centers")
        best_graph = self._connect_backbone(best_graph, disk_center_pole_node_ids, coords, source_idx)
        if self.request.debug >= 2:
            self._plot_current_graph(best_graph, title="Base Alg solver - star graph + backbone")

        # Step 4: Split long edges to satisfy R constraint
        if self.request.debug >= 1:
            print("Step 4: Split long edges with intermediate poles")
        final_graph = self.split_long_edges_w_poles(best_graph)

        if self.request.debug >= 1:
            n_poles = sum(1 for _, d in final_graph.nodes(data=True) if d.get('type') == 'pole')
            print(f"SimpleAlgSteinerSolver completed. Final pole count: {n_poles}")
            self._plot_current_graph(final_graph, title="Base Alg solver - final graph")

        return final_graph
