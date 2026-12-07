#!/usr/bin/env ruby
require 'xcodeproj'
raise 'usage: add-ui-test-target.rb path/to/Klarity.xcodeproj' unless ARGV[0]
project = Xcodeproj::Project.open(ARGV[0])
app = project.targets.find { |t| t.name == 'Klarity' } || project.targets.find { |t| t.product_type == 'com.apple.product-type.application' }
raise 'Klarity app target not found' unless app

if (old = project.targets.find { |t| t.name == 'KlarityUITests' })
  old.resources_build_phase.files.each { |f| f.remove_from_project } if old.respond_to?(:resources_build_phase)
  project.targets.delete(old)
end

tests_path = File.join(File.dirname(ARGV[0]), 'KlarityUITests')
group = project.main_group['KlarityUITests'] || project.main_group.new_group('KlarityUITests', tests_path)
swift = group.files.find { |f| f.display_name == 'KlarityUITests.swift' } || group.new_file(File.join(tests_path, 'KlarityUITests.swift'))

target = project.new_target(:ui_test_bundle, 'KlarityUITests', :ios, '16.4')
target.add_file_references([swift])
target.add_dependency(app)
target.build_configurations.each do |config|
  s = config.build_settings
  s['GENERATE_INFOPLIST_FILE'] = 'YES'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '16.4'
  s['TARGETED_DEVICE_FAMILY'] = '1,2'
  s['SWIFT_VERSION'] = '5.0'
  s['PRODUCT_NAME'] = 'KlarityUITests'
  s['PRODUCT_MODULE_NAME'] = 'KlarityUITests'
  s['PRODUCT_BUNDLE_IDENTIFIER'] = 'com.samayhuf.klarity.uitests'
  s['WRAPPER_EXTENSION'] = 'xctest'
  s['TEST_TARGET_NAME'] = app.name
  s['CODE_SIGNING_ALLOWED'] = 'YES'
  s['CODE_SIGN_IDENTITY'] = '-'
  s['CODE_SIGNING_REQUIRED'] = 'NO'
  s['DEVELOPMENT_TEAM'] = ''
  s['LD_RUNPATH_SEARCH_PATHS'] = '$(inherited) @executable_path/Frameworks @loader_path/Frameworks'
  s['SDKROOT'] = 'iphoneos'
  s['SUPPORTED_PLATFORMS'] = 'iphonesimulator iphoneos'
end
project.save

scheme_path = File.join(ARGV[0], 'xcshareddata', 'xcschemes', "#{app.name}.xcscheme")
raise "scheme not found: #{scheme_path}" unless File.exist?(scheme_path)
scheme = Xcodeproj::XCScheme.new(scheme_path)
# Drop a leftover testable with the same name, then add ours.
scheme.test_action.testables.reject! { |t| t.buildable_references.any? { |r| r.target_name == 'KlarityUITests' } }
ref = Xcodeproj::XCScheme::TestAction::TestableReference.new(target)
scheme.test_action.add_testable(ref)
scheme.save!
puts "added KlarityUITests to #{app.name} scheme"
