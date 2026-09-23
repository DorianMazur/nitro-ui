#import <UIKit/UIKit.h>
#import "Benchmark.h"

@interface BenchmarkAppDelegate : UIResponder <UIApplicationDelegate>
@property(nonatomic, strong) UIWindow *window;
@property(nonatomic, strong) UILabel *status;
@end

@implementation BenchmarkAppDelegate
- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)options {
  application.idleTimerDisabled = YES;
  self.window = [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  UIViewController *controller = [UIViewController new];
  controller.view.backgroundColor = UIColor.systemBackgroundColor;
  self.status = [[UILabel alloc] initWithFrame:CGRectInset(self.window.bounds, 24, 100)];
  self.status.numberOfLines = 0;
  self.status.font = [UIFont monospacedSystemFontOfSize:16 weight:UIFontWeightRegular];
  self.status.text = @"Yoga benchmark\n\nRunning FFI / Fabric / JSI control\nRelease · physical iPhone\n\nPlease keep this app visible.";
  [controller.view addSubview:self.status];
  self.window.rootViewController = controller;
  [self.window makeKeyAndVisible];
  dispatch_time_t start = dispatch_time(DISPATCH_TIME_NOW, 2 * NSEC_PER_SEC);
  dispatch_after(start, dispatch_get_main_queue(), ^{
    StartYogaBenchmark(^(NSString *result, NSString *error) {
      if (error != nil) {
        self.status.text = error;
        NSLog(@"YOGA_BENCH_ERROR %@", error);
        return;
      }
      NSArray<NSURL *> *directories = [[NSFileManager defaultManager] URLsForDirectory:NSDocumentDirectory inDomains:NSUserDomainMask];
      NSURL *file = [directories.firstObject URLByAppendingPathComponent:@"results.json"];
      NSError *writeError = nil;
      BOOL written = [result writeToURL:file atomically:YES encoding:NSUTF8StringEncoding error:&writeError];
      if (written) {
        self.status.text = @"Yoga benchmark complete\n\nAll layout checks passed.\nResults saved to Documents/results.json";
        NSLog(@"YOGA_BENCH_DONE %@", file.path);
      } else {
        self.status.text = writeError.description;
        NSLog(@"YOGA_BENCH_ERROR %@", writeError);
      }
    });
  });
  return YES;
}
@end

int main(int argc, char *argv[]) {
  @autoreleasepool {
    return UIApplicationMain(argc, argv, nil, @"BenchmarkAppDelegate");
  }
}
