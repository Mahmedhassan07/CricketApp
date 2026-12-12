import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/status_badge.dart';
import '../../core/widgets/team_flag.dart';
import '../../data/models/app_models.dart';
import '../../data/models/match.dart';
import '../../data/models/player.dart';
import '../../data/services/api_client.dart';
import '../../data/services/app_services.dart';
import '../auth/login_screen.dart';

class PredictionScreen extends StatefulWidget {
  const PredictionScreen({super.key, required this.match});

  final Match match;

  @override
  State<PredictionScreen> createState() => _PredictionScreenState();
}

class _PredictionScreenState extends State<PredictionScreen> {
  bool _loading = true;
  String? _error;
  ScoringRules? _rules;
  List<PredictionRecord> _existing = [];

  String? _selectedWinnerId;
  late String _scoreTeamId;
  final _teamScoreController = TextEditingController();

  String? _selectedBatterName;
  final _playerRunsController = TextEditingController();

  String? _selectedBowlerName;

  PredictionType? _submittingType;

  @override
  void initState() {
    super.initState();
    _scoreTeamId = widget.match.team1.id;
    _selectedWinnerId = widget.match.team1.id;
    final batters = _allBatters();
    if (batters.isNotEmpty) _selectedBatterName = batters.first.name;
    final bowlers = _allBowlers();
    if (bowlers.isNotEmpty) _selectedBowlerName = bowlers.first.name;
    _loadData();
  }

  @override
  void dispose() {
    _teamScoreController.dispose();
    _playerRunsController.dispose();
    super.dispose();
  }

  List<({String name, String teamShort, String role})> _allBatters() {
    final list = <({String name, String teamShort, String role})>[];
    for (final p in widget.match.team1Squad) {
      list.add((name: p.name, teamShort: widget.match.team1.shortName, role: p.roleLabel));
    }
    for (final p in widget.match.team2Squad) {
      list.add((name: p.name, teamShort: widget.match.team2.shortName, role: p.roleLabel));
    }
    return list;
  }

  List<({String name, String teamShort, String role})> _allBowlers() {
    bool isBowlerLike(Player p) =>
        p.role == PlayerRole.bowler || p.role == PlayerRole.allRounder;

    final filtered = <({String name, String teamShort, String role})>[
      for (final p in widget.match.team1Squad.where(isBowlerLike))
        (name: p.name, teamShort: widget.match.team1.shortName, role: p.roleLabel),
      for (final p in widget.match.team2Squad.where(isBowlerLike))
        (name: p.name, teamShort: widget.match.team2.shortName, role: p.roleLabel),
    ];
    return filtered.isNotEmpty ? filtered : _allBatters();
  }

  Future<void> _loadData() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rulesFuture = AppServices.backend.getScoringRules();
      final predsFuture = AppServices.backend.isLoggedIn
          ? AppServices.backend.getMatchPredictions(widget.match.id)
          : Future.value(<PredictionRecord>[]);
      final results = await Future.wait([rulesFuture, predsFuture]);
      if (!mounted) return;
      setState(() {
        _rules = results[0] as ScoringRules;
        _existing = results[1] as List<PredictionRecord>;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  PredictionRecord? _findPrediction(PredictionType type) {
    for (final p in _existing) {
      if (p.type == type) return p;
    }
    return null;
  }

  Future<void> _submit({
    required PredictionType type,
    required String predictedValue,
    String? targetTeamId,
    String? targetPlayerName,
  }) async {
    if (!AppServices.backend.isLoggedIn) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please log in to submit predictions')),
      );
      return;
    }

    setState(() => _submittingType = type);
    try {
      final created = await AppServices.backend.submitPrediction(
        matchId: widget.match.id,
        type: type,
        predictedValue: predictedValue,
        targetTeamId: targetTeamId,
        targetPlayerName: targetPlayerName,
      );
      if (!mounted) return;
      setState(() {
        _existing = [..._existing, created];
        _submittingType = null;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('${type.label} prediction submitted!')),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _submittingType = null);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final match = widget.match;
    final isOpen = match.isPredictionOpen;
    final isLoggedIn = AppServices.backend.isLoggedIn;

    return Scaffold(
      backgroundColor: AppColors.surfaceAlt,
      appBar: AppBar(
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
        titleTextStyle: const TextStyle(
          color: Colors.white,
          fontSize: 19,
          fontWeight: FontWeight.w700,
        ),
        title: Text('Predict • ${match.shortTitle}'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: AppColors.primary))
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(_error!, textAlign: TextAlign.center),
                        const SizedBox(height: 12),
                        ElevatedButton(
                          onPressed: _loadData,
                          child: const Text('Retry'),
                        ),
                      ],
                    ),
                  ),
                )
              : RefreshIndicator(
                  color: AppColors.primary,
                  onRefresh: _loadData,
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      _MatchHeaderCard(match: match, isOpen: isOpen),
                      const SizedBox(height: 12),
                      if (_rules != null) _ScoringRulesCard(rules: _rules!),
                      if (!isLoggedIn) ...[
                        const SizedBox(height: 12),
                        Card(
                          child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                const Text(
                                  'Sign in required to predict',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                const Text(
                                  'Create an account or log in to submit predictions and compete for monthly rewards.',
                                  style: TextStyle(color: AppColors.textSecondary),
                                ),
                                const SizedBox(height: 12),
                                ElevatedButton(
                                  onPressed: () => Navigator.of(context).pushAndRemoveUntil(
                                    MaterialPageRoute(builder: (_) => const LoginScreen()),
                                    (_) => false,
                                  ),
                                  child: const Text('Sign In / Register'),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ] else ...[
                        const SizedBox(height: 12),
                        _buildWinnerSection(match, isOpen),
                        const SizedBox(height: 12),
                        _buildTeamScoreSection(match, isOpen),
                        const SizedBox(height: 12),
                        _buildPlayerRunsSection(match, isOpen),
                        const SizedBox(height: 12),
                        _buildTopBowlerSection(match, isOpen),
                      ],
                    ],
                  ),
                ),
    );
  }

  Widget _buildWinnerSection(Match match, bool isOpen) {
    final existing = _findPrediction(PredictionType.winner);
    return _PredictionCard(
      title: '1. Match Winner',
      subtitle: 'Pick the team that will win this match',
      existing: existing,
      isOpen: isOpen,
      displayExistingValue: (p) =>
          p.predictedValue == match.team1.id ? match.team1.name : match.team2.name,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: _TeamSelectTile(
                  team: match.team1,
                  selected: _selectedWinnerId == match.team1.id,
                  onTap: () => setState(() => _selectedWinnerId = match.team1.id),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _TeamSelectTile(
                  team: match.team2,
                  selected: _selectedWinnerId == match.team2.id,
                  onTap: () => setState(() => _selectedWinnerId = match.team2.id),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          ElevatedButton(
            onPressed: _submittingType == PredictionType.winner || _selectedWinnerId == null
                ? null
                : () => _submit(
                      type: PredictionType.winner,
                      predictedValue: _selectedWinnerId!,
                      targetTeamId: _selectedWinnerId,
                    ),
            child: _submittingType == PredictionType.winner
                ? const _BtnSpinner()
                : const Text('Submit Winner Prediction'),
          ),
        ],
      ),
    );
  }

  Widget _buildTeamScoreSection(Match match, bool isOpen) {
    final existing = _findPrediction(PredictionType.teamScore);
    return _PredictionCard(
      title: '2. Final Team Score',
      subtitle: 'Predict total innings runs for a team (partial points for close guesses)',
      existing: existing,
      isOpen: isOpen,
      displayExistingValue: (p) {
        final teamName =
            p.targetTeamId == match.team2.id ? match.team2.shortName : match.team1.shortName;
        return '$teamName: ${p.predictedValue} runs';
      },
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SegmentedButton<String>(
            segments: [
              ButtonSegment(value: match.team1.id, label: Text(match.team1.name)),
              ButtonSegment(value: match.team2.id, label: Text(match.team2.name)),
            ],
            selected: {_scoreTeamId},
            onSelectionChanged: (sel) => setState(() => _scoreTeamId = sel.first),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _teamScoreController,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(
              labelText: 'Predicted Final Score (Runs)',
              hintText: 'e.g. 185',
              prefixIcon: Icon(Icons.scoreboard_outlined),
            ),
          ),
          const SizedBox(height: 12),
          ElevatedButton(
            onPressed: _submittingType == PredictionType.teamScore
                ? null
                : () {
                    final parsed = int.tryParse(_teamScoreController.text.trim());
                    if (parsed == null || parsed < 0 || parsed > 1000) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Enter a valid score (0 - 1000)')),
                      );
                      return;
                    }
                    _submit(
                      type: PredictionType.teamScore,
                      predictedValue: '$parsed',
                      targetTeamId: _scoreTeamId,
                    );
                  },
            child: _submittingType == PredictionType.teamScore
                ? const _BtnSpinner()
                : const Text('Submit Team Score Prediction'),
          ),
        ],
      ),
    );
  }

  Widget _buildPlayerRunsSection(Match match, bool isOpen) {
    final existing = _findPrediction(PredictionType.playerRuns);
    final batters = _allBatters();
    return _PredictionCard(
      title: '3. Individual Player Runs',
      subtitle: 'Predict how many runs a player will score',
      existing: existing,
      isOpen: isOpen,
      displayExistingValue: (p) =>
          '${p.targetPlayerName ?? ''}: ${p.predictedValue} runs',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (batters.isEmpty)
            const Text(
              'Squad list not yet announced for this match.',
              style: TextStyle(color: AppColors.textSecondary),
            )
          else ...[
            DropdownButtonFormField<String>(
              initialValue: _selectedBatterName,
              isExpanded: true,
              decoration: const InputDecoration(
                labelText: 'Select Player',
                prefixIcon: Icon(Icons.sports_cricket_outlined),
              ),
              items: [
                for (final b in batters)
                  DropdownMenuItem(
                    value: b.name,
                    child: Text('${b.name} (${b.teamShort} • ${b.role})'),
                  ),
              ],
              onChanged: (v) => setState(() => _selectedBatterName = v),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _playerRunsController,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                labelText: 'Predicted Runs',
                hintText: 'e.g. 48',
                prefixIcon: Icon(Icons.numbers),
              ),
            ),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: _submittingType == PredictionType.playerRuns ||
                      _selectedBatterName == null
                  ? null
                  : () {
                      final parsed = int.tryParse(_playerRunsController.text.trim());
                      if (parsed == null || parsed < 0 || parsed > 500) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text('Enter valid runs (0 - 500)')),
                        );
                        return;
                      }
                      _submit(
                        type: PredictionType.playerRuns,
                        predictedValue: '$parsed',
                        targetPlayerName: _selectedBatterName,
                      );
                    },
              child: _submittingType == PredictionType.playerRuns
                  ? const _BtnSpinner()
                  : const Text('Submit Player Runs Prediction'),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildTopBowlerSection(Match match, bool isOpen) {
    final existing = _findPrediction(PredictionType.topBowler);
    final bowlers = _allBowlers();
    return _PredictionCard(
      title: '4. Top-Performing Bowler',
      subtitle: 'Points awarded based on final wickets & economy ranking',
      existing: existing,
      isOpen: isOpen,
      displayExistingValue: (p) => p.predictedValue,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (bowlers.isEmpty)
            const Text(
              'Squad list not yet announced for this match.',
              style: TextStyle(color: AppColors.textSecondary),
            )
          else ...[
            DropdownButtonFormField<String>(
              initialValue: _selectedBowlerName,
              isExpanded: true,
              decoration: const InputDecoration(
                labelText: 'Select Bowler',
                prefixIcon: Icon(Icons.sports_baseball_outlined),
              ),
              items: [
                for (final b in bowlers)
                  DropdownMenuItem(
                    value: b.name,
                    child: Text('${b.name} (${b.teamShort} • ${b.role})'),
                  ),
              ],
              onChanged: (v) => setState(() => _selectedBowlerName = v),
            ),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: _submittingType == PredictionType.topBowler ||
                      _selectedBowlerName == null
                  ? null
                  : () => _submit(
                        type: PredictionType.topBowler,
                        predictedValue: _selectedBowlerName!,
                        targetPlayerName: _selectedBowlerName,
                      ),
              child: _submittingType == PredictionType.topBowler
                  ? const _BtnSpinner()
                  : const Text('Submit Top Bowler Prediction'),
            ),
          ],
        ],
      ),
    );
  }
}

class _MatchHeaderCard extends StatelessWidget {
  const _MatchHeaderCard({required this.match, required this.isOpen});

  final Match match;
  final bool isOpen;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                StatusBadge(status: match.status),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    '${match.series} • ${match.stage}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                Column(
                  children: [
                    TeamFlag(team: match.team1, size: 40),
                    const SizedBox(height: 4),
                    Text(match.team1.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                  ],
                ),
                const Text('VS', style: TextStyle(fontWeight: FontWeight.w800, color: AppColors.textSecondary)),
                Column(
                  children: [
                    TeamFlag(team: match.team2, size: 40),
                    const SizedBox(height: 4),
                    Text(match.team2.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                  ],
                ),
              ],
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: isOpen ? AppColors.primarySoft : AppColors.completedSoft,
                borderRadius: BorderRadius.circular(AppTheme.radiusSmall),
              ),
              child: Row(
                children: [
                  Icon(
                    isOpen ? Icons.lock_open_rounded : Icons.lock_outline_rounded,
                    size: 16,
                    color: isOpen ? AppColors.primaryDark : AppColors.textSecondary,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      isOpen
                          ? 'Predictions open until ${Formatters.date(match.startTime)}, ${Formatters.time(match.startTime)}'
                          : 'Predictions locked (match already started or finished)',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: isOpen ? AppColors.primaryDark : AppColors.textSecondary,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ScoringRulesCard extends StatelessWidget {
  const _ScoringRulesCard({required this.rules});

  final ScoringRules rules;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: ExpansionTile(
        leading: const Icon(Icons.stars_rounded, color: AppColors.primary),
        title: const Text(
          'How Points Are Scored',
          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
        ),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
        children: [
          _ruleRow('Match Winner', '${rules.winnerExactPoints} pts for correct team'),
          _ruleRow(
            'Final Team Score',
            'Up to ${rules.teamScoreMaxPoints + rules.teamScoreExactBonus} pts (partial within ±${rules.teamScoreMaxDiff} runs)',
          ),
          _ruleRow(
            'Player Runs',
            'Up to ${rules.playerRunsMaxPoints + rules.playerRunsExactBonus} pts (partial within ±${rules.playerRunsMaxDiff} runs)',
          ),
          _ruleRow(
            'Top Bowler',
            '#1: ${rules.topBowlerTop1Points} pts • #2: ${rules.topBowlerTop2Points} pts • #3: ${rules.topBowlerTop3Points} pts',
          ),
        ],
      ),
    );
  }

  Widget _ruleRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 120,
            child: Text(
              label,
              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
            ),
          ),
        ],
      ),
    );
  }
}

class _PredictionCard extends StatelessWidget {
  const _PredictionCard({
    required this.title,
    required this.subtitle,
    required this.existing,
    required this.isOpen,
    required this.displayExistingValue,
    required this.child,
  });

  final String title;
  final String subtitle;
  final PredictionRecord? existing;
  final bool isOpen;
  final String Function(PredictionRecord) displayExistingValue;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    title,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                ),
                if (existing != null)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: existing!.isEvaluated
                          ? AppColors.primarySoft
                          : AppColors.upcomingSoft,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      existing!.isEvaluated
                          ? '+${existing!.pointsAwarded ?? 0} pts'
                          : 'Submitted',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: existing!.isEvaluated
                            ? AppColors.primaryDark
                            : AppColors.upcoming,
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              subtitle,
              style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
            ),
            const SizedBox(height: 12),
            if (existing != null)
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.surfaceAlt,
                  borderRadius: BorderRadius.circular(AppTheme.radiusSmall),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Your pick: ${displayExistingValue(existing!)}',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    if (existing!.scoringBreakdown != null) ...[
                      const SizedBox(height: 4),
                      Text(
                        existing!.scoringBreakdown!,
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppColors.primaryDark,
                        ),
                      ),
                    ] else ...[
                      const SizedBox(height: 4),
                      const Text(
                        'Locked • Points will be calculated once the match finishes.',
                        style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                      ),
                    ],
                  ],
                ),
              )
            else if (!isOpen)
              const Text(
                'Prediction window closed for this match.',
                style: TextStyle(color: AppColors.textMuted, fontStyle: FontStyle.italic),
              )
            else
              child,
          ],
        ),
      ),
    );
  }
}

class _TeamSelectTile extends StatelessWidget {
  const _TeamSelectTile({
    required this.team,
    required this.selected,
    required this.onTap,
  });

  final dynamic team;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AppTheme.radiusSmall),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
        decoration: BoxDecoration(
          color: selected ? AppColors.primarySoft : AppColors.surfaceAlt,
          borderRadius: BorderRadius.circular(AppTheme.radiusSmall),
          border: Border.all(
            color: selected ? AppColors.primary : AppColors.border,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Column(
          children: [
            TeamFlag(team: team, size: 36),
            const SizedBox(height: 6),
            Text(
              team.name as String,
              textAlign: TextAlign.center,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontWeight: FontWeight.w700,
                color: selected ? AppColors.primaryDark : AppColors.textPrimary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _BtnSpinner extends StatelessWidget {
  const _BtnSpinner();

  @override
  Widget build(BuildContext context) {
    return const SizedBox(
      height: 18,
      width: 18,
      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
    );
  }
}
