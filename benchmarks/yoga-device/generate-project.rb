require 'xcodeproj'

root = File.expand_path(__dir__)
build = File.join(root, '.build')
deps = File.join(build, 'deps')
project = Xcodeproj::Project.new(File.join(build, 'YogaBenchmark.xcodeproj'))
target = project.new_target(:application, 'YogaBenchmark', :ios, '18.0')
team = ENV.fetch('DEVELOPMENT_TEAM')
headers = [
  File.join(root),
  File.join(build, 'generated'),
  File.join(deps, 'rncore/ReactNativeHeaders.xcframework/ios-arm64/Headers'),
  File.join(deps, 'rndeps/packages/react-native/third-party/ReactNativeDependenciesHeaders.xcframework/ios-arm64/Headers'),
  File.join(deps, 'hermes/destroot/include'),
  File.join(build, 'compiler/lib/config'),
  File.join(deps, 'hermes-source/include'),
  File.join(deps, 'hermes-source/public'),
]
frameworks = [
  File.join(deps, 'rncore/React.xcframework/ios-arm64/React.framework'),
  File.join(deps, 'rndeps/packages/react-native/third-party/ReactNativeDependencies.xcframework/ios-arm64/ReactNativeDependencies.framework'),
  File.join(deps, 'hermes/destroot/Library/Frameworks/universal/hermesvm.xcframework/ios-arm64/hermesvm.framework'),
]
configurations = project.build_configurations + target.build_configurations
configurations.each do |configuration|
  settings = configuration.build_settings
  settings['DEVELOPMENT_TEAM'] = team
  settings['CODE_SIGN_STYLE'] = 'Automatic'
  settings['PRODUCT_BUNDLE_IDENTIFIER'] = 'com.margelo.YogaPathBenchmark'
  settings['GENERATE_INFOPLIST_FILE'] = 'YES'
  settings['INFOPLIST_KEY_CFBundleDisplayName'] = 'Yoga Benchmark'
  settings['INFOPLIST_KEY_UILaunchScreen_Generation'] = 'YES'
  settings['INFOPLIST_KEY_UIFileSharingEnabled'] = 'YES'
  settings['INFOPLIST_KEY_UISupportedInterfaceOrientations'] = 'UIInterfaceOrientationPortrait'
  settings['IPHONEOS_DEPLOYMENT_TARGET'] = '18.0'
  settings['TARGETED_DEVICE_FAMILY'] = '1'
  settings['CLANG_CXX_LANGUAGE_STANDARD'] = 'c++20'
  settings['CLANG_ENABLE_OBJC_ARC'] = 'YES'
  settings['GCC_C_LANGUAGE_STANDARD'] = 'gnu11'
  settings['GCC_OPTIMIZATION_LEVEL'] = '3'
  settings['GCC_PREPROCESSOR_DEFINITIONS'] = ['$(inherited)', 'NDEBUG=1', 'STATIC_HERMES=1']
  settings['OTHER_CFLAGS'] = ['$(inherited)', '-fno-strict-aliasing', '-fno-strict-overflow']
  settings['HEADER_SEARCH_PATHS'] = headers.map { |path| "\"#{path}\"" }
  framework_directories = frameworks.map { |path| File.dirname(path) }
  settings['FRAMEWORK_SEARCH_PATHS'] = framework_directories.map { |path| "\"#{path}\"" }
  settings['LD_RUNPATH_SEARCH_PATHS'] = ['$(inherited)', '@executable_path/Frameworks']
  settings['ENABLE_USER_SCRIPT_SANDBOXING'] = 'NO'
  settings['DEBUG_INFORMATION_FORMAT'] = 'dwarf-with-dsym'
  settings['ENABLE_BITCODE'] = 'NO'
end
['App.mm', 'Benchmark.mm', '.build/generated/yoga.c'].each do |name|
  path = File.join(root, name)
  reference = project.main_group.new_file(path)
  target.source_build_phase.add_file_reference(reference)
end
workload = project.main_group.new_file(File.join(root, 'workload.js'))
target.resources_build_phase.add_file_reference(workload)
embed = target.new_copy_files_build_phase('Embed Frameworks')
embed.dst_subfolder_spec = '10'
frameworks.each do |path|
  reference = project.frameworks_group.new_file(path)
  target.frameworks_build_phase.add_file_reference(reference)
  build_file = embed.add_file_reference(reference)
  build_file.settings = { 'ATTRIBUTES' => ['CodeSignOnCopy', 'RemoveHeadersOnCopy'] }
end
target.add_system_framework('UIKit')
target.add_system_framework('Foundation')
target.add_system_framework('CoreGraphics')
project.save
scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(target)
scheme.set_launch_target(target)
scheme.save_as(project.path, 'YogaBenchmark', true)
puts project.path
