import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/widgets/placeholder_view.dart';
import '../../data/models/app_models.dart';
import '../../data/models/match.dart';
import '../../data/services/api_client.dart';
import '../../data/services/app_services.dart';

class AdminScreen extends StatefulWidget {
  const AdminScreen({super.key});

  @override
  State<AdminScreen> createState() => _AdminScreenState();
}

class _AdminScreenState extends State<AdminScreen> {
  bool _loading = true;
  String? _error;
  List<Match> _matches = [];
  List<RewardItem> _rewards = [];
  ScoringRules? _rules;

  final _winnerPtsCtrl = TextEditingController();
  final _teamMaxCtrl = TextEditingController();
  final _teamDiffCtrl = TextEditingController();
  final _playerMaxCtrl = TextEditingController();
  final _bowlerTop1Ctrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  @override
  void dispose() {
    _winnerPtsCtrl.dispose();
    _teamMaxCtrl.dispose();
    _teamDiffCtrl.dispose();
    _playerMaxCtrl.dispose();
    _bowlerTop1Ctrl.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        AppServices.matches.getMatches(),
        AppServices.backend.getAdminRewards(),
        AppServices.backend.getScoringRules(),
      ]);
      if (!mounted) return;
      final rules = results[2] as ScoringRules;
      _winnerPtsCtrl.text = '${rules.winnerExactPoints}';
      _teamMaxCtrl.text = '${rules.teamScoreMaxPoints}';
      _teamDiffCtrl.text = '${rules.teamScoreMaxDiff}';
      _playerMaxCtrl.text = '${rules.playerRunsMaxPoints}';
      _bowlerTop1Ctrl.text = '${rules.topBowlerTop1Points}';

      setState(() {
        _matches = results[0] as List<Match>;
        _rewards = results[1] as List<RewardItem>;
        _rules = rules;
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

  Future<void> _completeMatch(Match match) async {
    try {
      final count = await AppServices.backend.completeMockMatch(match.id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('${match.shortTitle} completed & $count predictions scored!')),
      );
      await _loadAll();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  Future<void> _closeCurrentMonth() async {
    try {
      final res = await AppServices.backend.closeMonth();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Month ${res['monthKey']} closed & archived! Next: ${res['nextMonthKey']}',
          ),
        ),
      );
      await _loadAll();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  Future<void> _editRewardDialog(RewardItem reward) async {
    String selectedStatus = reward.status;
    final refCtrl = TextEditingController(text: reward.deliveryReference ?? '');
    final notesCtrl = TextEditingController(text: reward.fulfillmentNotes ?? '');

    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Fulfill #${reward.finalRank} ${reward.rewardTier} Ticket'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('Winner: ${reward.username ?? ''} (${reward.winnerCountry})'),
                Text('Series: ${reward.eligibleSeries} (${reward.seriesCountry})',
                    style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: selectedStatus,
                  decoration: const InputDecoration(labelText: 'Verification / Delivery Status'),
                  items: const [
                    DropdownMenuItem(value: 'pending_verification', child: Text('Pending Verification')),
                    DropdownMenuItem(value: 'verified', child: Text('Winner Verified')),
                    DropdownMenuItem(value: 'delivery_arranged', child: Text('Delivery Arranged')),
                    DropdownMenuItem(value: 'delivered', child: Text('Delivered')),
                    DropdownMenuItem(value: 'cancelled', child: Text('Cancelled')),
                  ],
                  onChanged: (v) {
                    if (v != null) setDialogState(() => selectedStatus = v);
                  },
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: refCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Delivery / Ticket Reference',
                    hintText: 'e.g. COURIER-2027-01',
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: notesCtrl,
                  maxLines: 2,
                  decoration: const InputDecoration(
                    labelText: 'Fulfillment Notes',
                    hintText: 'Verification & delivery notes',
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );

    if (saved == true) {
      try {
        await AppServices.backend.updateAdminReward(
          rewardId: reward.id,
          status: selectedStatus,
          deliveryReference: refCtrl.text.trim(),
          fulfillmentNotes: notesCtrl.text.trim(),
        );
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Reward fulfillment updated')),
        );
        await _loadAll();
      } on ApiException catch (e) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    }
    refCtrl.dispose();
    notesCtrl.dispose();
  }

  Future<void> _saveScoringRules() async {
    if (_rules == null) return;
    final next = ScoringRules(
      winnerExactPoints: int.tryParse(_winnerPtsCtrl.text) ?? _rules!.winnerExactPoints,
      teamScoreMaxPoints: int.tryParse(_teamMaxCtrl.text) ?? _rules!.teamScoreMaxPoints,
      teamScoreExactBonus: _rules!.teamScoreExactBonus,
      teamScoreMaxDiff: int.tryParse(_teamDiffCtrl.text) ?? _rules!.teamScoreMaxDiff,
      playerRunsMaxPoints: int.tryParse(_playerMaxCtrl.text) ?? _rules!.playerRunsMaxPoints,
      playerRunsExactBonus: _rules!.playerRunsExactBonus,
      playerRunsMaxDiff: _rules!.playerRunsMaxDiff,
      topBowlerTop1Points: int.tryParse(_bowlerTop1Ctrl.text) ?? _rules!.topBowlerTop1Points,
      topBowlerTop2Points: _rules!.topBowlerTop2Points,
      topBowlerTop3Points: _rules!.topBowlerTop3Points,
    );
    try {
      await AppServices.backend.updateScoringRules(next);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Scoring rules saved')),
      );
      await _loadAll();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Admin Console'),
          bottom: const TabBar(
            labelColor: AppColors.primary,
            unselectedLabelColor: AppColors.textSecondary,
            indicatorColor: AppColors.primary,
            tabs: [
              Tab(text: 'Matches & Month'),
              Tab(text: 'Rewards'),
              Tab(text: 'Scoring'),
            ],
          ),
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator(color: AppColors.primary))
            : _error != null
                ? Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(_error!),
                        const SizedBox(height: 12),
                        ElevatedButton(onPressed: _loadAll, child: const Text('Retry')),
                      ],
                    ),
                  )
                : TabBarView(
                    children: [
                      _buildMatchesTab(),
                      _buildRewardsTab(),
                      _buildScoringTab(),
                    ],
                  ),
      ),
    );
  }

  Widget _buildMatchesTab() {
    final openMatches = _matches.where((m) => m.status != MatchStatus.completed).toList();
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Monthly Competition Rollover',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Archives current rankings, assigns Rank 1 (VIP) and Rank 2 (Standard) rewards, and starts a fresh leaderboard.',
                  style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                ),
                const SizedBox(height: 12),
                ElevatedButton.icon(
                  onPressed: _closeCurrentMonth,
                  icon: const Icon(Icons.archive_outlined),
                  label: const Text('Close Current Month & Generate Rewards'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        const Text(
          'Simulate Match Completion & Evaluate Predictions',
          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
        ),
        const SizedBox(height: 8),
        if (openMatches.isEmpty)
          const PlaceholderView(
            icon: Icons.check_circle_outline,
            title: 'All matches completed',
          )
        else
          for (final m in openMatches) ...[
            Card(
              child: ListTile(
                title: Text(m.shortTitle, style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text('${m.series} • ${m.status.name.toUpperCase()}'),
                trailing: ElevatedButton(
                  style: ElevatedButton.styleFrom(minimumSize: const Size(110, 38)),
                  onPressed: () => _completeMatch(m),
                  child: const Text('Complete'),
                ),
              ),
            ),
            const SizedBox(height: 8),
          ],
      ],
    );
  }

  Widget _buildRewardsTab() {
    if (_rewards.isEmpty) {
      return const PlaceholderView(
        icon: Icons.card_giftcard_outlined,
        title: 'No rewards generated yet',
        message: 'Close a monthly competition to generate Rank 1 & Rank 2 rewards.',
      );
    }
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: _rewards.length,
      separatorBuilder: (_, _) => const SizedBox(height: 10),
      itemBuilder: (_, i) {
        final r = _rewards[i];
        return Card(
          child: ListTile(
            contentPadding: const EdgeInsets.all(14),
            title: Text(
              '${r.monthKey} • #${r.finalRank} ${r.rewardTier} Ticket',
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            subtitle: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SizedBox(height: 4),
                Text('Winner: ${r.username ?? ''} (${r.winnerCountry})'),
                Text('Series: ${r.eligibleSeries} • ${r.seriesCountry}'),
                Text(
                  'Status: ${r.statusLabel}',
                  style: const TextStyle(fontWeight: FontWeight.w600, color: AppColors.primaryDark),
                ),
                if (r.deliveryReference != null && r.deliveryReference!.isNotEmpty)
                  Text('Ref: ${r.deliveryReference}', style: const TextStyle(fontSize: 12)),
              ],
            ),
            trailing: IconButton(
              icon: const Icon(Icons.edit_outlined, color: AppColors.primary),
              onPressed: () => _editRewardDialog(r),
            ),
          ),
        );
      },
    );
  }

  Widget _buildScoringTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Configurable Scoring Rules',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: _winnerPtsCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Match Winner Points'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _teamMaxCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Team Score Max Partial Points'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _teamDiffCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Team Score Max Runs Difference'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _playerMaxCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Player Runs Max Partial Points'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _bowlerTop1Ctrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Top Bowler #1 Points'),
                ),
                const SizedBox(height: 18),
                ElevatedButton(
                  onPressed: _saveScoringRules,
                  child: const Text('Save Scoring Rules'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
