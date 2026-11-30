#pragma once

#include <jsi/jsi.h>
#include <linux/perf_event.h>
#include <sys/ioctl.h>
#include <sys/syscall.h>
#include <unistd.h>

#include <cerrno>
#include <cstdint>
#include <ctime>
#include <memory>
#include <stdexcept>
#include <system_error>

namespace react_nitro_benchmark {
namespace jsi = facebook::jsi;

class CounterFile {
public:
  CounterFile(uint64_t event, int group) {
    perf_event_attr attr{};
    attr.size = sizeof(attr);
    attr.type = PERF_TYPE_HARDWARE;
    attr.config = event;
    attr.disabled = group == -1;
    attr.exclude_kernel = 1;
    attr.exclude_hv = 1;
    attr.read_format = PERF_FORMAT_GROUP | PERF_FORMAT_TOTAL_TIME_ENABLED | PERF_FORMAT_TOTAL_TIME_RUNNING;
    _fd = static_cast<int>(syscall(__NR_perf_event_open, &attr, 0, -1, group, PERF_FLAG_FD_CLOEXEC));
    if (_fd < 0) throw std::system_error(errno, std::generic_category(), "perf_event_open");
  }
  ~CounterFile() { close(_fd); }
  CounterFile(const CounterFile&) = delete;
  CounterFile& operator=(const CounterFile&) = delete;
  int get() const { return _fd; }
private:
  int _fd;
};

struct GroupReading {
  uint64_t count;
  uint64_t enabledNs;
  uint64_t runningNs;
  uint64_t cycles;
  uint64_t instructions;
};

inline int64_t threadCpuNs() {
  timespec value{};
  if (clock_gettime(CLOCK_THREAD_CPUTIME_ID, &value) != 0) {
    throw std::system_error(errno, std::generic_category(), "clock_gettime");
  }
  return static_cast<int64_t>(value.tv_sec) * 1000000000 + value.tv_nsec;
}

class CounterWindow {
public:
  CounterWindow()
      : _thread(gettid()), _leader(PERF_COUNT_HW_CPU_CYCLES, -1), _member(PERF_COUNT_HW_INSTRUCTIONS, _leader.get()) {
    _startCpuNs = threadCpuNs();
    if (ioctl(_leader.get(), PERF_EVENT_IOC_ENABLE, PERF_IOC_FLAG_GROUP) < 0) {
      throw std::system_error(errno, std::generic_category(), "enable counter group");
    }
  }
  jsi::Object finish(jsi::Runtime& runtime) {
    if (gettid() != _thread) throw std::runtime_error("benchmark interval crossed OS threads");
    if (ioctl(_leader.get(), PERF_EVENT_IOC_DISABLE, PERF_IOC_FLAG_GROUP) < 0) {
      throw std::system_error(errno, std::generic_category(), "disable counter group");
    }
    const int64_t cpuNs = threadCpuNs() - _startCpuNs;
    GroupReading reading{};
    const auto bytes = read(_leader.get(), &reading, sizeof(reading));
    if (bytes < 0) throw std::system_error(errno, std::generic_category(), "read counter group");
    if (bytes != sizeof(reading) || reading.count != 2 || reading.runningNs == 0 ||
        reading.runningNs > reading.enabledNs || reading.instructions == 0 || reading.cycles == 0) {
      throw std::runtime_error("incomplete PMU group reading");
    }
    jsi::Object out(runtime);
    out.setProperty(runtime, "cycles", static_cast<double>(reading.cycles));
    out.setProperty(runtime, "instructions", static_cast<double>(reading.instructions));
    out.setProperty(runtime, "enabledNs", static_cast<double>(reading.enabledNs));
    out.setProperty(runtime, "runningNs", static_cast<double>(reading.runningNs));
    out.setProperty(runtime, "threadCpuMs", static_cast<double>(cpuNs) / 1000000.0);
    out.setProperty(runtime, "tid", static_cast<double>(_thread));
    return out;
  }
private:
  pid_t _thread;
  CounterFile _leader;
  CounterFile _member;
  int64_t _startCpuNs;
};

inline void install(jsi::Runtime& runtime) {
  // Both functions share the window. Overlapping intervals would make attribution ambiguous.
  struct State { std::unique_ptr<CounterWindow> window; };
  auto state = std::make_shared<State>();
  auto startName = jsi::PropNameID::forAscii(runtime, "__nitroStartBenchmarkCounters");
  auto start = jsi::Function::createFromHostFunction(runtime, startName, 0,
      [state](jsi::Runtime&, const jsi::Value&, const jsi::Value*, size_t) -> jsi::Value {
        if (state->window) throw std::runtime_error("overlapping counter windows");
        state->window = std::make_unique<CounterWindow>();
        return jsi::Value::undefined();
      });
  auto endName = jsi::PropNameID::forAscii(runtime, "__nitroEndBenchmarkCounters");
  auto end = jsi::Function::createFromHostFunction(runtime, endName, 0,
      [state](jsi::Runtime& rt, const jsi::Value&, const jsi::Value*, size_t) -> jsi::Value {
        if (!state->window) throw std::runtime_error("missing counter window");
        auto window = std::move(state->window);
        return window->finish(rt);
      });
  runtime.global().setProperty(runtime, "__nitroStartBenchmarkCounters", std::move(start));
  runtime.global().setProperty(runtime, "__nitroEndBenchmarkCounters", std::move(end));
}
} // namespace react_nitro_benchmark
