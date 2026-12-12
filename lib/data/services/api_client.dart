import 'dart:convert';
import 'package:http/http.dart' as http;

class ApiException implements Exception {
  const ApiException(this.message, {this.statusCode});

  final String message;
  final int? statusCode;

  @override
  String toString() => message;
}

class ApiClient {
  ApiClient({required this.baseUrl, http.Client? client})
      : _client = client ?? http.Client();

  final String baseUrl;
  final http.Client _client;
  String? token;

  Map<String, String> _headers() => {
        'Content-Type': 'application/json',
        if (token != null && token!.isNotEmpty) 'Authorization': 'Bearer $token',
      };

  Future<Map<String, dynamic>> get(String path) async {
    return _send(() => _client.get(
          Uri.parse('$baseUrl$path'),
          headers: _headers(),
        ));
  }

  Future<Map<String, dynamic>> post(String path, [Map<String, dynamic>? body]) async {
    return _send(() => _client.post(
          Uri.parse('$baseUrl$path'),
          headers: _headers(),
          body: jsonEncode(body ?? <String, dynamic>{}),
        ));
  }

  Future<Map<String, dynamic>> put(String path, Map<String, dynamic> body) async {
    return _send(() => _client.put(
          Uri.parse('$baseUrl$path'),
          headers: _headers(),
          body: jsonEncode(body),
        ));
  }

  Future<Map<String, dynamic>> patch(String path, Map<String, dynamic> body) async {
    return _send(() => _client.patch(
          Uri.parse('$baseUrl$path'),
          headers: _headers(),
          body: jsonEncode(body),
        ));
  }

  Future<Map<String, dynamic>> _send(
    Future<http.Response> Function() request,
  ) async {
    try {
      final response = await request().timeout(const Duration(seconds: 12));
      Map<String, dynamic> data = <String, dynamic>{};
      if (response.body.isNotEmpty) {
        final decoded = jsonDecode(response.body);
        if (decoded is Map<String, dynamic>) {
          data = decoded;
        }
      }
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return data;
      }
      final errMsg = data['error'] as String? ??
          'Request failed (${response.statusCode})';
      throw ApiException(errMsg, statusCode: response.statusCode);
    } on ApiException {
      rethrow;
    } catch (e) {
      throw ApiException('Unable to reach server at $baseUrl. Make sure the backend is running.');
    }
  }
}
