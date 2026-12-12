class Team {
  const Team({
    required this.id,
    required this.name,
    required this.shortName,
    this.flagCode,
    this.colorValue = 0xFF15803D,
  });

  final String id;

  /// Full name, e.g. "India".
  final String name;

  /// Short code shown on cards, e.g. "IND".
  final String shortName;

  /// ISO country code for the flag ("IN", "GB-ENG"). Null for teams
  /// without a country flag (e.g. West Indies); the UI shows initials.
  final String? flagCode;

  /// Fallback circle color (ARGB) used when there's no flag.
  final int colorValue;

  factory Team.fromJson(Map<String, dynamic> json) => Team(
        id: json['id'] as String,
        name: json['name'] as String,
        shortName: json['shortName'] as String,
        flagCode: json['flagCode'] as String?,
        colorValue: (json['colorValue'] as num?)?.toInt() ?? 0xFF15803D,
      );
}
