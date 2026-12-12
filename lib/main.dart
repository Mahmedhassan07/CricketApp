import 'package:flutter/material.dart';

import 'core/config/app_config.dart';
import 'core/theme/app_theme.dart';
import 'data/services/api_client.dart';
import 'data/services/api_match_service.dart';
import 'data/services/app_services.dart';
import 'data/services/backend_service.dart';
import 'data/services/mock_match_service.dart';
import 'features/auth/login_screen.dart';

void main() {
  if (AppConfig.useLocalMock) {
    AppServices.matches = MockMatchService();
    AppServices.backend = MockBackendService();
  } else {
    final client = ApiClient(baseUrl: AppConfig.baseUrl);
    AppServices.matches = ApiMatchService(client);
    AppServices.backend = ApiBackendService(client);
  }

  runApp(const CricketLiveApp());
}

class CricketLiveApp extends StatelessWidget {
  const CricketLiveApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Wicketly',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light,
      home: const LoginScreen(),
    );
  }
}
