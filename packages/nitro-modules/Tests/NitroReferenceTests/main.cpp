#include <NitroModulesCxx/BorrowingReference.hpp>
#include <atomic>
#include <iostream>
#include <latch>
#include <stdexcept>
#include <thread>
#include <type_traits>

using namespace margelo::nitro;

static_assert(std::is_nothrow_move_constructible_v<WeakReference<int>>);
static_assert(std::is_nothrow_move_assignable_v<WeakReference<int>>);
static_assert(std::is_nothrow_move_constructible_v<BorrowingReference<int>>);
static_assert(std::is_nothrow_move_assignable_v<BorrowingReference<int>>);

void require(bool condition, const char* message) {
  if (!condition) {
    throw std::runtime_error(message);
  }
}

struct TrackedValue {
  std::atomic<int>& destructions;
  ~TrackedValue() {
    ++destructions;
  }
};

void testOwnership() {
  BorrowingReference<TrackedValue> empty;
  require(empty.weak().lock() == nullptr, "An empty reference must stay empty");
  require(WeakReference<TrackedValue>().lock() == nullptr, "An empty weak reference must stay empty");

  std::atomic<int> destructions = 0;
  BorrowingReference<TrackedValue> first(new TrackedValue{destructions});
  auto weak = first.weak();
  auto copy = first;
  auto moved = std::move(first);
  require(first == nullptr, "Moving must empty the source");
  copy = {};
  require(destructions == 0, "A remaining owner must keep the value alive");

  BorrowingReference<TrackedValue> assigned(new TrackedValue{destructions});
  assigned = std::move(moved);
  require(moved == nullptr && destructions == 1, "Move assignment must release its previous value");
  auto locked = weak.lock();
  assigned = {};
  require(locked != nullptr && destructions == 1, "Locking must retain the value");
  locked = {};
  require(destructions == 2 && weak.lock() == nullptr, "The last owner must delete the value exactly once");
}

void testInvalidation() {
  std::atomic<int> destructions = 0;
  BorrowingReference<TrackedValue> first(new TrackedValue{destructions});
  auto second = first;
  auto weak = first.weak();
  auto weakCopy = weak;
  auto weakMoved = std::move(weakCopy);
  require(weakCopy.lock() == nullptr, "Moving a weak reference must empty the source");
  first.destroy();
  require(first == nullptr && second == nullptr && weakMoved.lock() == nullptr, "Destroy must invalidate every reference");
  second.destroy();
  first = {};
  second = {};
  require(destructions == 1, "Invalidation must delete the value exactly once");
}

void testCasts() {
  struct FirstBase {
    int first = 1;
  };
  struct SecondBase {
    int second = 2;
  };
  struct Derived : FirstBase, SecondBase {
    std::atomic<int>& destructions;
    explicit Derived(std::atomic<int>& count) : destructions(count) {}
    ~Derived() {
      ++destructions;
    }
  };

  std::atomic<int> destructions = 0;
  BorrowingReference<Derived> derived(new Derived(destructions));
  auto base = derived.as<SecondBase>();
  auto weak = base.weak();
  require(base->second == 2, "Casting must preserve the adjusted base pointer");
  derived = {};
  require(destructions == 0 && weak.lock() != nullptr, "A cast must share ownership");
  base.destroy();
  require(destructions == 1 && weak.lock() == nullptr, "A cast must preserve the original deleter");
}

void testReleaseDuringDestruction() {
  struct BlockingValue {
    std::latch& entered;
    std::latch& finish;
    ~BlockingValue() {
      entered.count_down();
      finish.wait();
    }
  };

  std::latch entered(1);
  std::latch finish(1);
  BorrowingReference<BlockingValue> reference(new BlockingValue{entered, finish});
  auto weak = reference.weak();
  std::thread worker([reference = std::move(reference)]() mutable { reference = {}; });
  entered.wait();
  auto locked = weak.lock();
  bool revived = locked != nullptr;
  // Simulate cache pruning while the last owner is still deleting the value.
  weak = {};
  finish.count_down();
  worker.join();
  require(!revived, "Lock must not revive a value whose destruction has started");
}

void testConcurrentRelease() {
  constexpr int iterations = 1000;
  std::atomic<int> destructions = 0;
  for (int i = 0; i < iterations; ++i) {
    BorrowingReference<TrackedValue> owner(new TrackedValue{destructions});
    auto weak = owner.weak();
    auto otherWeak = weak;
    std::atomic<bool> start = false;
    auto wait = [&] {
      while (!start.load()) {
        std::this_thread::yield();
      }
    };
    std::thread releaseOwner([&] {
      wait();
      owner = {};
    });
    std::thread lockAndRelease([&] {
      wait();
      auto locked = weak.lock();
      weak = {};
      if (locked != nullptr) {
        locked.destroy();
      }
    });
    std::thread releaseWeak([&] {
      wait();
      otherWeak = {};
    });
    start = true;
    releaseOwner.join();
    lockAndRelease.join();
    releaseWeak.join();
  }
  require(destructions == iterations, "Concurrent release must destroy each value exactly once");
}

int main() {
  try {
    testOwnership();
    testInvalidation();
    testCasts();
    testReleaseDuringDestruction();
    testConcurrentRelease();
    std::cout << "Reference tests passed.\n";
    return 0;
  } catch (const std::exception& error) {
    std::cerr << error.what() << '\n';
    return 1;
  }
}
