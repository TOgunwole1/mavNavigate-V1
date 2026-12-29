Pod::Spec.new do |s|
  s.name           = 'TextReader'
  s.version        = '1.0.0'
  s.summary        = 'Reads the words in a picture or a PDF, on the phone'
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'MavNavigate'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'ImageIO', 'PDFKit', 'Vision'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = '**/*.{h,m,swift}'
end
