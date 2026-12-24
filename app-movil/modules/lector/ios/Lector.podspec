Pod::Spec.new do |s|
  s.name = 'Lector'
  s.version = '1.0.0'
  s.summary = 'El lector de cartas de PokeDoc'
  s.author = 'PokeDoc'
  s.homepage = 'https://pokedoc.es'
  s.license = 'UNLICENSED'
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  # Los dos modelos de la huella (Huellas.swift) y las de cada carta: los mismos que en Android.
  s.dependency 'TensorFlowLiteSwift', '~> 2.17.0'
  s.resource_bundles = { 'Huellas' => ['recursos/huellas/*'] }
  s.source_files = '**/*.swift'
end
