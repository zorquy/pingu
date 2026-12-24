Pod::Spec.new do |s|
  s.name = 'Casa'
  s.version = '1.0.0'
  s.summary = 'Lo que PokeDoc deja fuera de la app: widgets, la ronda en la isla y el buscador'
  s.author = 'PokeDoc'
  s.homepage = 'https://pokedoc.es'
  s.license = 'UNLICENSED'
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
