enum PlayerRole { batter, bowler, allRounder, wicketKeeper }

class Player {
  const Player({
    required this.name,
    required this.role,
    this.isCaptain = false,
  });

  final String name;
  final PlayerRole role;
  final bool isCaptain;

  String get roleLabel => switch (role) {
        PlayerRole.batter => 'Batter',
        PlayerRole.bowler => 'Bowler',
        PlayerRole.allRounder => 'All-rounder',
        PlayerRole.wicketKeeper => 'Wicket-keeper',
      };

  factory Player.fromJson(Map<String, dynamic> json) => Player(
        name: json['name'] as String,
        role: switch (json['role'] as String? ?? 'batter') {
          'bowler' => PlayerRole.bowler,
          'allRounder' => PlayerRole.allRounder,
          'wicketKeeper' => PlayerRole.wicketKeeper,
          _ => PlayerRole.batter,
        },
        isCaptain: json['isCaptain'] as bool? ?? false,
      );
}
