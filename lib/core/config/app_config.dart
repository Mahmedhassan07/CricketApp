import 'package:flutter/foundation.dart';

/// Environment configuration for the Flutter frontend.
///
/// Override at build/run time with:
///   flutter run --dart-define=API_BASE_URL=http://localhost:3000
///   flutter run --dart-define=USE_LOCAL_MOCK=true
class AppConfig {
  AppConfig._();

  static const String _definedBaseUrl =
      String.fromEnvironment('API_BASE_URL', defaultValue: '');

  static const bool useLocalMock =
      bool.fromEnvironment('USE_LOCAL_MOCK', defaultValue: false);

  static String get baseUrl {
    if (_definedBaseUrl.isNotEmpty) {
      return _definedBaseUrl.endsWith('/')
          ? _definedBaseUrl.substring(0, _definedBaseUrl.length - 1)
          : _definedBaseUrl;
    }
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:3000';
    }
    return 'http://localhost:3000';
  }
}
