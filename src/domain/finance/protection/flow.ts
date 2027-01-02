// Integral min-cost flow with a fixed sink and one supply node per goal.
// Reverse arcs can change the receipt used by an earlier goal, never its net supply.
interface Edge {
  from: number;
  to: number;
  left: number;
  cost: bigint;
  reverse: number;
}
export class Network {
  private size = 0;
  private edges: Edge[] = [];
  node() {
    return this.size++;
  }
  connect(from: number, to: number, limit: number, cost = 0n) {
    const index = this.edges.length;
    const edge = { from, to, left: limit, cost, reverse: index + 1 };
    this.edges.push(edge, {
      from: to,
      to: from,
      left: 0,
      cost: -cost,
      reverse: index,
    });
    return Object.assign(() => limit - edge.left, { edge });
  }
  // A feasible path bundle of cost zero cannot increase the prior optimum.
  // Update both directions so later augmentations can reroute these cents.
  tryPreferred(paths: Edge[][], demand: number) {
    const used = new Map<Edge, number>();
    let remaining = demand;
    for (const path of paths) {
      const amount = path[0].left;
      remaining -= amount;
      if (remaining < 0) return false;
      for (const edge of path) {
        const total = (used.get(edge) ?? 0) + amount;
        if (edge.cost !== 0n || total > edge.left) return false;
        used.set(edge, total);
      }
    }
    if (remaining !== 0) return false;
    for (const [edge, amount] of used) {
      edge.left -= amount;
      this.edges[edge.reverse].left += amount;
    }
    return true;
  }
  send(source: number, sink: number, demand: number, maxCost?: bigint) {
    let remaining = demand;
    while (remaining > 0) {
      const distance: (bigint | undefined)[] = Array(this.size);
      const path: Edge[] = [];
      distance[source] = 0n;
      // Bellman-Ford accepts negative reverse costs. Strict improvements keep ties stable.
      for (let pass = 1; pass < this.size; pass++) {
        let improved = false;
        for (const edge of this.edges) {
          const start = distance[edge.from];
          if (!edge.left || start === undefined || edge.from === sink) continue;
          const cost = start + edge.cost;
          const prior = distance[edge.to];
          if (prior !== undefined && cost >= prior) continue;
          distance[edge.to] = cost;
          path[edge.to] = edge;
          improved = true;
        }
        if (!improved) break;
      }
      if (!path[sink] || (maxCost !== undefined && distance[sink]! > maxCost))
        break;
      const route: Edge[] = [];
      let amount = remaining;
      for (let v = sink; v !== source;) {
        const edge = path[v];
        if (!edge || route.length >= this.size)
          throw new Error("Invalid residual path");
        amount = Math.min(amount, edge.left);
        route.push(edge);
        v = edge.from;
      }
      for (const edge of route) {
        edge.left -= amount;
        this.edges[edge.reverse].left += amount;
      }
      remaining -= amount;
    }
    return remaining;
  }
}
