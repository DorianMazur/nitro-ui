"""Summarize interleaved Android performance measurements as GitHub Markdown."""

import argparse
import json
import math
import statistics
from pathlib import Path


def add_sample(sessions, row):
    if not isinstance(row, dict):
        raise ValueError("expected a JSON object")
    session = row.get("session")
    pair = row.get("pair")
    position = row.get("position")
    variant = row.get("variant")
    metrics = row.get("metrics")
    if not isinstance(session, str) or not session.strip():
        raise ValueError("expected a session identifier")
    if type(pair) is not int or pair < 1:
        raise ValueError("expected a positive pair number")
    if type(position) is not int or position not in (1, 2):
        raise ValueError("expected position 1 or 2")
    if variant not in ("baseline", "candidate"):
        raise ValueError("expected variant baseline or candidate")
    if not isinstance(metrics, dict) or not metrics:
        raise ValueError("expected a nonempty metrics object")
    for name, value in metrics.items():
        if not name or type(value) not in (int, float) or not math.isfinite(value):
            raise ValueError(f"invalid numeric metric {name!r}")

    pairs = sessions.setdefault(session, {})
    launches = pairs.setdefault(pair, {})
    if position in launches:
        raise ValueError(f"duplicate launch in {session}, pair {pair}, position {position}")
    launches[position] = (variant, metrics)


def read_sessions(paths):
    sessions = {}
    for path in paths:
        with path.open() as source:
            for line_number, line in enumerate(source, 1):
                try:
                    row = json.loads(line)
                    add_sample(sessions, row)
                except ValueError as error:
                    raise ValueError(f"{path}:{line_number}: {error}") from error
    if not sessions:
        raise ValueError("no measurements")
    return sessions


def ordered_pairs(pairs, expected_count):
    count = len(pairs)
    if expected_count is not None and count != expected_count:
        raise ValueError(f"expected {expected_count} pairs, found {count}")
    if count < 2 or count % 2 or min(pairs) != 1 or max(pairs) != count:
        raise ValueError("expected an even number of consecutive pairs starting at 1")

    previous_first = None
    names = None
    samples = []
    for number in range(1, count + 1):
        launches = pairs[number]
        if len(launches) != 2:
            raise ValueError(f"pair {number} is incomplete")
        first, first_metrics = launches[1]
        second, second_metrics = launches[2]
        if first == second or first == previous_first:
            raise ValueError(f"pair {number} violates the alternating AB/BA order")
        previous_first = first
        if names is None:
            names = first_metrics.keys()
        if first_metrics.keys() != names or second_metrics.keys() != names:
            raise ValueError(f"pair {number} has inconsistent metric names")
        samples.append((first, {first: first_metrics, second: second_metrics}))
    return samples


def median_interval(blocks):
    # The two tails of Binomial(n, 0.5) determine the order statistics
    # that cover the population median with at least 95% confidence.
    n = len(blocks)
    outcomes = 2 ** n
    tail = 0
    rank = 0
    for index in range(n // 2):
        tail += math.comb(n, index)
        if 40 * tail > outcomes:
            break
        rank += 1
    if rank == 0:
        return None
    ordered = sorted(blocks)
    return ordered[rank - 1], ordered[-rank]


def level(values):
    median = statistics.median(values)
    mean = statistics.fmean(values)
    if mean <= 0:
        return f"{median:.5g} (CV n/a)"
    deviation = statistics.stdev(values)
    return f"{median:.5g} ({deviation / mean:.1%})"


def metric_row(name, samples):
    baseline = [arms["baseline"][name] for _, arms in samples]
    candidate = [arms["candidate"][name] for _, arms in samples]
    relative = min(baseline) > 0 and min(candidate) > 0
    changes = []
    by_order = {"baseline": [], "candidate": []}
    for (first, _), a, b in zip(samples, baseline, candidate):
        change = math.log(b) - math.log(a) if relative else b - a
        changes.append(change)
        by_order[first].append(change)

    def display(change):
        if relative:
            ratio_change = math.expm1(change)
            return f"{ratio_change:+.2%}"
        return f"{change:+.5g}"

    blocks = [(ab + ba) / 2 for ab, ba in zip(changes[::2], changes[1::2])]
    estimate = statistics.median(blocks)
    interval = median_interval(blocks)
    bounds = "n/a"
    if interval is not None:
        low, high = interval
        bounds = f"{display(low)} to {display(high)}"
    deciles = statistics.quantiles(changes, n=10, method="inclusive")
    ab_median = statistics.median(by_order["baseline"])
    ba_median = statistics.median(by_order["candidate"])
    return (
        f"| {name} | {level(baseline)} | {level(candidate)} | {display(estimate)} | {bounds} "
        f"| {display(deciles[0])} to {display(deciles[-1])} "
        f"| {display(ab_median)} / {display(ba_median)} |"
    )


def report(sessions, expected_count):
    lines = ["## Paired Android performance"]
    for session, pairs in sessions.items():
        try:
            samples = ordered_pairs(pairs, expected_count)
        except ValueError as error:
            raise ValueError(f"{session}: {error}") from error
        lines.extend([
            "",
            f"### {session} ({len(samples)} pairs)",
            "",
            "| Metric | Baseline median (CV) | Candidate median (CV) | Change | 95% interval "
            "| Pair P10 to P90 | AB / BA medians |",
            "|---|---:|---:|---:|---:|---:|---:|",
        ])
        _, first = samples[0]
        for name in sorted(first["baseline"]):
            lines.append(metric_row(name, samples))
    lines.extend([
        "",
        "Positive change means the candidate value is higher. Each adjacent AB/BA block "
        "contributes one mean log ratio. Change is the median across blocks, converted to percent. "
        "Metrics containing zero or negative readings use absolute differences in the metric's units.",
        "",
        "CV is the sample standard deviation divided by the mean. Pair P10 to P90 shows the "
        "spread of individual paired changes. AB runs the baseline first and BA runs the candidate first. "
        "The rank-based interval assumes independent blocks within a session and requires at least 12 pairs.",
    ])
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("raw", nargs="+", type=Path, help="one JSONL sample per measured launch")
    parser.add_argument("--expect-pairs", type=int, help="planned measured pairs per session")
    args = parser.parse_args()
    try:
        sessions = read_sessions(args.raw)
        markdown = report(sessions, args.expect_pairs)
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")
    print(markdown)
