import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/async_view.dart';
import '../../core/widgets/placeholder_view.dart';
import '../../data/models/app_models.dart';
import '../../data/services/app_services.dart';

class LeaderboardScreen extends StatefulWidget {
  const LeaderboardScreen({super.key});

  @override
  State<LeaderboardScreen> createState() => _LeaderboardScreenState();
}

class _LeaderboardScreenState extends State<LeaderboardScreen> {
  String? _selectedMonth;
  late Future<LeaderboardData> _future;

  @override
  void initState() {
    super.initState();
    _future = AppServices.backend.getLeaderboard();
  }

  Future<void> _loadMonth(String? monthKey) async {
    final next = AppServices.backend.getLeaderboard(monthKey: monthKey);
    setState(() {
      _selectedMonth = monthKey;
      _future = next;
    });
    await next;
  }

  Future<void> _refresh() => _loadMonth(_selectedMonth);

  @override
  Widget build(BuildContext context) {
    final currentUserId = AppServices.backend.currentUser?.id;

    return Scaffold(
      appBar: AppBar(title: const Text('Points Leaderboard')),
      body: AsyncView<LeaderboardData>(
        future: _future,
        onRetry: _refresh,
        builder: (context, data) {
          final months = data.availableMonths;
          final effectiveMonth = months.any((m) => m.monthKey == data.monthKey)
              ? data.monthKey
              : (months.isNotEmpty ? months.first.monthKey : data.monthKey);

          return RefreshIndicator(
            color: AppColors.primary,
            onRefresh: _refresh,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
              children: [
                _RewardsBanner(isClosed: data.isClosed),
                const SizedBox(height: 12),
                if (months.isNotEmpty)
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                      child: Row(
                        children: [
                          const Icon(Icons.calendar_month, color: AppColors.primary),
                          const SizedBox(width: 10),
                          const Text(
                            'Period:',
                            style: TextStyle(fontWeight: FontWeight.w600),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: DropdownButtonHideUnderline(
                              child: DropdownButton<String>(
                                value: effectiveMonth,
                                isExpanded: true,
                                items: [
                                  for (final m in months)
                                    DropdownMenuItem(
                                      value: m.monthKey,
                                      child: Text(
                                        '${m.monthKey} (${m.isClosed ? 'Archived' : 'Active'})',
                                      ),
                                    ),
                                ],
                                onChanged: (val) {
                                  if (val != null) _loadMonth(val);
                                },
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                if (data.isClosed && data.rewards.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  _ArchivedRewardsCard(rewards: data.rewards),
                ],
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        data.isClosed ? 'Archived Standings' : 'Monthly Rankings',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '${data.entries.length} players',
                      style: const TextStyle(color: AppColors.textSecondary, fontSize: 12),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                if (data.entries.isEmpty)
                  const Padding(
                    padding: EdgeInsets.only(top: 24),
                    child: PlaceholderView(
                      icon: Icons.emoji_events_outlined,
                      title: 'No points recorded yet',
                      message: 'Submit match predictions to appear on this month\'s leaderboard!',
                    ),
                  )
                else
                  Card(
                    child: Column(
                      children: [
                        for (var i = 0; i < data.entries.length; i++) ...[
                          if (i > 0) const Divider(),
                          _LeaderboardRow(
                            entry: data.entries[i],
                            isMe: data.entries[i].userId == currentUserId,
                          ),
                        ],
                      ],
                    ),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _RewardsBanner extends StatelessWidget {
  const _RewardsBanner({required this.isClosed});

  final bool isClosed;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [AppColors.primaryDark, AppColors.primary],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(AppTheme.radius),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.16),
              shape: BoxShape.circle,
            ),
            child: const Icon(Icons.confirmation_number_outlined, color: Colors.white, size: 26),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  isClosed ? 'Competition Closed • Rewards Assigned' : 'Monthly Ticket Rewards',
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 3),
                const Text(
                  'Rank #1 wins 1 VIP Cricket Ticket • Rank #2 wins 1 Standard Ticket for an upcoming series in or near your country.',
                  style: TextStyle(color: Colors.white70, fontSize: 12),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ArchivedRewardsCard extends StatelessWidget {
  const _ArchivedRewardsCard({required this.rewards});

  final List<RewardItem> rewards;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Monthly Winners & Ticket Rewards',
              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
            ),
            const SizedBox(height: 8),
            for (final r in rewards)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 14,
                      backgroundColor: r.finalRank == 1
                          ? const Color(0xFFFEF3C7)
                          : AppColors.completedSoft,
                      child: Text(
                        '#${r.finalRank}',
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          color: AppColors.textPrimary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${r.username ?? 'Winner'} • ${r.rewardTier} Ticket',
                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                          ),
                          Text(
                            '${r.eligibleSeries} (${r.seriesCountry}) • ${r.statusLabel}',
                            style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                          ),
                        ],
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

class _LeaderboardRow extends StatelessWidget {
  const _LeaderboardRow({required this.entry, required this.isMe});

  final LeaderboardEntry entry;
  final bool isMe;

  @override
  Widget build(BuildContext context) {
    final badgeBg = switch (entry.rank) {
      1 => const Color(0xFFFEF3C7),
      2 => const Color(0xFFE2E8F0),
      3 => const Color(0xFFFED7AA),
      _ => AppColors.surfaceAlt,
    };

    return Container(
      color: isMe ? AppColors.primarySoft.withValues(alpha: 0.6) : null,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: badgeBg, shape: BoxShape.circle),
            child: Text(
              '#${entry.rank}',
              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  isMe ? '${entry.username} (You)' : entry.username,
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    color: isMe ? AppColors.primaryDark : AppColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  entry.country,
                  style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                ),
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                '${entry.points} pts',
                style: const TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 15,
                  color: AppColors.primaryDark,
                ),
              ),
              if (entry.rank <= 2)
                Text(
                  entry.rank == 1 ? 'VIP Prize' : 'Std Prize',
                  style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: AppColors.upcoming),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
