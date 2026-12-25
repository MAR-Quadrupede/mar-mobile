require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

Pod::Spec.new do |s|
  s.name           = 'MarCoreNative'
  s.version        = package['version']
  s.summary        = 'M.A.R. Rust Core Native Bridge for Expo'
  s.description    = 'Bridges mar-core Rust library via UniFFI to Expo Modules'
  s.license        = 'MIT'
  s.author         = 'M.A.R. Team'
  s.homepage       = 'https://gianlucamorello.it'
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.source_files = 'MarCoreNativeModule.swift', 'Generated/*.swift'
  s.vendored_frameworks = 'MarCore.xcframework'
end
