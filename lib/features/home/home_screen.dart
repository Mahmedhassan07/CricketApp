import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/async_view.dart';
import '../../core/widgets/placeholder_view.dart';
import '../../data/models/match.dart';
import '../../data/services/app_services.dart';
import 'widgets/home_header.dart';
import 'widgets/match_card.dart';
import 'widgets/promo_banner.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({
    super.key,
    required this.onViewAll,
    this.onOpenPredictions,
    this.onOpenLeaderboard,
    this.onOpenProfile,
  });

  /// Switches the bottom nav to the Matches tab.
  final VoidCallback onViewAll;
  final VoidCallback? onOpenPredictions;
  final VoidCallback? onOpenLeaderboard;
  final VoidCallback? onOpenProfile;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  late Future<List<Match>> _matchesFuture;
  bool _showSearch = false;
  String _searchQuery = '';
  final _searchController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _matchesFuture = AppServices.matches.getMatches();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    final future = AppServices.matches.getMatches();
    setState(() {
      _matchesFuture = future;
    });
    await future;
  }

  void _toggleSearch() {
    setState(() {
      _showSearch = !_showSearch;
      if (!_showSearch) {
        _searchQuery = '';
        _searchController.clear();
      }
    });
  }

  void _showNotifications() {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Match & Prediction Updates',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 12),
              ListTile(
                leading: const Icon(Icons.online_prediction, color: AppColors.primary),
                title: const Text('Upcoming matches open for predictions'),
                subtitle: const Text('Submit winner, score, batter & bowler picks before match start.'),
                onTap: () {
                  Navigator.pop(ctx);
                  widget.onOpenPredictions?.call();
                },
              ),
              ListTile(
                leading: const Icon(Icons.emoji_events_outlined, color: AppColors.primary),
                title: const Text('Monthly Ticket Rewards'),
                subtitle: const Text('Rank #1 wins a VIP ticket; Rank #2 wins a Standard ticket.'),
                onTap: () {
                  Navigator.pop(ctx);
                  widget.onOpenLeaderboard?.call();
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: RefreshIndicator(
        color: AppColors.primary,
        onRefresh: _refresh,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
          children: [
            HomeHeader(
              onSearch: _toggleSearch,
              onNotifications: _showNotifications,
            ),
            if (_showSearch) ...[
              const SizedBox(height: 12),
              TextField(
                controller: _searchController,
                onChanged: (v) => setState(() => _searchQuery = v.trim().toLowerCase()),
                decoration: InputDecoration(
                  hintText: 'Search team, series, or venue...',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: _toggleSearch,
                  ),
                ),
              ),
            ],
            const SizedBox(height: 16),
            const PromoBanner(),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: _QuickNavCard(
                    icon: Icons.online_prediction_rounded,
                    label: 'Predictions',
                    onTap: widget.onOpenPredictions,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: _QuickNavCard(
                    icon: Icons.leaderboard_outlined,
                    label: 'Leaderboard',
                    onTap: widget.onOpenLeaderboard,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: _QuickNavCard(
                    icon: Icons.person_outline,
                    label: 'Profile',
                    onTap: widget.onOpenProfile,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 18),
            Row(
              children: [
                const Text(
                  'Matches',
                  style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
                ),
                const Spacer(),
                TextButton(
                  onPressed: widget.onViewAll,
                  child: const Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text('View All'),
                      SizedBox(width: 4),
                      Icon(Icons.arrow_forward, size: 16),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            AsyncView<List<Match>>(
              future: _matchesFuture,
              onRetry: _refresh,
              builder: (context, matches) {
                var featured = [
                  ...matches.where((m) => m.status == MatchStatus.live),
                  ...matches.where((m) => m.status == MatchStatus.upcoming),
                ];
                if (_searchQuery.isNotEmpty) {
                  featured = featured.where((m) {
                    return m.team1.name.toLowerCase().contains(_searchQuery) ||
                        m.team2.name.toLowerCase().contains(_searchQuery) ||
                        m.series.toLowerCase().contains(_searchQuery) ||
                        m.venue.toLowerCase().contains(_searchQuery);
                  }).toList();
                }

                if (featured.isEmpty) {
                  return const PlaceholderView(
                    icon: Icons.sports_cricket_outlined,
                    title: 'No matching fixtures',
                    message: 'Try clearing your search or check Completed matches.',
                  );
                }

                return Column(
                  children: [
                    for (final match in featured) ...[
                      MatchCard(match: match),
                      const SizedBox(height: 12),
                    ],
                  ],
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _QuickNavCard extends StatelessWidget {
  const _QuickNavCard({
    required this.icon,
    required this.label,
    this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.surfaceAlt,
      borderRadius: BorderRadius.circular(AppTheme.radiusSmall),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppTheme.radiusSmall),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppTheme.radiusSmall),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            children: [
              Icon(icon, color: AppColors.primary, size: 22),
              const SizedBox(height: 4),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
