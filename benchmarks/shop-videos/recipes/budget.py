from bisect import bisect_right
from math import ceil, isclose

from retina import Draw, DENSITY
from skin import BORDER, MUTED, SECONDARY, heading, marker

RISE_SECONDS = 0.24


class SwipeTrace:
    def __init__(self, capture, end):
        events = capture["hitches"]
        self.starts = capture["gestures"]
        self.contributions = [[] for _ in self.starts]
        boundaries = [*self.starts, end]
        previous_end = self.starts[0]
        for event in sorted(events, key=lambda row: row["time"]):
            presentation = event["time"]
            start = max(previous_end, presentation - event["lateMs"] / 1000)
            for column, (left, right) in enumerate(zip(boundaries, boundaries[1:])):
                duration = min(right, presentation) - max(left, start)
                if duration > 0:
                    self.contributions[column].append((presentation, duration * 1000))
            previous_end = max(previous_end, presentation)
        total = sum(self.values_at(end))
        assert isclose(total, capture["hitchTimeMs"], abs_tol=0.01)

    def values_at(self, time):
        values = []
        for swipe in self.contributions:
            value = 0.0
            for presentation, milliseconds in swipe:
                if presentation > time:
                    break
                fraction = min(1.0, (time - presentation) / RISE_SECONDS)
                ease = fraction * fraction * (3 - 2 * fraction)
                value += milliseconds * ease
            values.append(value)
        return values


class BudgetChart:
    def __init__(self, box, left, right, traces, colors, names, fonts, end):
        self.box = box
        self.left, self.right = left, right
        self.traces = traces
        self.colors, self.names = colors, names
        self.title, self.unit, self.legend, self.valuefont = fonts
        self.count = len(traces[0].starts)
        assert all(len(trace.starts) == self.count for trace in traces)
        highest = max(max(trace.values_at(end)) for trace in traces)
        self.step = max(10, 10 * ceil(highest / 40))
        self.top, self.baseline = box[1] + 85, box[3] - 39
        self.slot = (right - left) / self.count

    def center(self, index):
        return self.left + (index + 0.5) * self.slot

    def y(self, ms):
        pixels_per_ms = (self.baseline - self.top) / (4 * self.step)
        return self.baseline - ms * pixels_per_ms

    def draw_base(self, draw, paper):
        x, y, r, b = self.box
        draw.rectangle(self.box, fill=paper, outline=BORDER)
        heading(draw, (x + 26, y + 34), "Time over frame budget", self.title)
        for value in range(0, 4 * self.step + 1, self.step):
            tick = self.y(value)
            draw.line((self.left, tick, self.right, tick), fill=BORDER)
            draw.text(
                (self.left - 13, tick),
                f"{value} ms",
                font=self.unit,
                fill=MUTED,
                anchor="rm",
            )
        draw.text(
            (self.left - 13, b - 20), "Swipe", font=self.unit, fill=MUTED, anchor="rm"
        )
        for index in range(self.count):
            draw.text(
                (self.center(index), b - 20),
                str(index + 1),
                font=self.unit,
                fill=MUTED,
                anchor="mm",
            )

    def draw_at(self, canvas, time):
        draw = Draw(canvas)
        x, y, r, b = self.box
        for app, trace in enumerate(self.traces):
            color = self.colors[app]
            values = trace.values_at(time)
            legend_x = x + 26 + 320 * app
            marker(draw, legend_x + 3, y + 57, app)
            draw.text(
                (legend_x + 25, y + 57),
                self.names[app].upper(),
                font=self.legend,
                fill=SECONDARY,
                anchor="lm",
            )
            draw.text(
                (legend_x + 282, y + 57),
                f"{sum(values):.1f} ms total",
                font=self.valuefont,
                fill=color,
                anchor="rm",
            )
            for index, value in enumerate(values):
                middle = self.center(index) + (2 * app - 1) * 9.5
                top = self.y(value)
                if round(top * DENSITY) < round(self.baseline * DENSITY):
                    draw.rectangle(
                        (middle - 7, top, middle + 7, self.baseline - 1 / DENSITY),
                        fill=color,
                    )
            active = bisect_right(trace.starts, time) - 1
            if active >= 0 and time < trace.starts[active] + 0.8:
                middle = self.center(active) + (2 * app - 1) * 6
                draw.line((middle - 4, b - 9, middle + 4, b - 9), fill=color, width=2)
