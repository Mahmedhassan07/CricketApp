import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/placeholder_view.dart';
import '../../core/widgets/status_badge.dart';
import '../../core/widgets/team_flag.dart';
import '../../data/models/app_models.dart';
import '../../data/models/match.dart';
import '../../data/services/app_services.dart';
import '../auth/login_screen.dart';
import 'prediction_screen.dart';
import '../shell/full_match.dart';
class PredictionsHubScreen extends StatefulWidget {
  const PredictionsHubScreen({super.key});

  @override
  State<PredictionsHubScreen> createState() => _PredictionsHubScreenState();
}

class _PredictionsHubScreenState extends State<PredictionsHubScreen> {
  late Future<({List<Match> matches, List<PredictionRecord> predictions})> _future;

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<({List<Match> matches, List<PredictionRecord> predictions})> _load() async {
    final matches = await AppServices.matches.getMatches();
    final preds = AppServices.backend.isLoggedIn
        ? await AppServices.backend.getMyPredictions()
        : <PredictionRecord>[];
    return (matches: matches, predictions: preds);
  }

  Future<void> _refresh() async {
    final next = _load();
    setState(() {
      _future = next;
    });
    await next;
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Predictions'),
          bottom: const TabBar(
            labelColor: AppColors.primary,
            unselectedLabelColor: AppColors.textSecondary,
            indicatorColor: AppColors.primary,
            tabs: [
              Tab(text: 'Upcoming Matches'),
              Tab(text: 'My Predictions'),
            ],
          ),
        ),
        body: FutureBuilder<({List<Match> matches, List<PredictionRecord> predictions})>(
          future: _future,
          builder: (context, snapshot) {
            if (snapshot.connectionState != ConnectionState.done) {
              return const Center(
                child: CircularProgressIndicator(color: AppColors.primary),
              );
            }
            if (snapshot.hasError) {
              return Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const PlaceholderView(
                    icon: Icons.wifi_off_rounded,
                    title: 'Could not load predictions',
                    message: 'Check your connection and try again.',
                  ),
                  TextButton(onPressed: _refresh, child: const Text('Retry')),
                ],
              );
            }

            final data = snapshot.data!;
            final upcoming = data.matches
                .where((m) => m.status == MatchStatus.upcoming)
                .toList();

            return TabBarView(
              children: [
                _UpcomingPredictList(
                  matches: upcoming,
                  predictions: data.predictions,
                  onRefresh: _refresh,
                ),
                _MyPredictionsList(
                  predictions: data.predictions,
                  onRefresh: _refresh,
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _UpcomingPredictList extends StatelessWidget {
  const _UpcomingPredictList({
    required this.matches,
    required this.predictions,
    required this.onRefresh,
  });

  final List<Match> matches;
  final List<PredictionRecord> predictions;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    if (matches.isEmpty) {
      return RefreshIndicator(
        onRefresh: onRefresh,
        child: ListView(
          children: const [
            SizedBox(height: 80),
            PlaceholderView(
              icon: Icons.event_busy_outlined,
              title: 'No upcoming matches',
              message: 'New fixtures will appear here when scheduled.',
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      color: AppColors.primary,
      onRefresh: onRefresh,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: matches.length,
        separatorBuilder: (_, _) => const SizedBox(height: 12),
        itemBuilder: (context, i) {
          final m = matches[i];
          final count = predictions.where((p) => p.matchId == m.id).length;
          return Card(
            child: InkWell(
              borderRadius: BorderRadius.circular(16),
              onTap: () async {
                await Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => FullMatch(match: m, builder: (full) => PredictionScreen(match: full))),
                );
                await onRefresh();
              },
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        StatusBadge(status: m.status),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            '${m.series} • ${m.stage}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 12,
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: count == 4
                                ? AppColors.primarySoft
                                : AppColors.surfaceAlt,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            '$count/4 picked',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: count == 4
                                  ? AppColors.primaryDark
                                  : AppColors.textSecondary,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        TeamFlag(team: m.team1, size: 36),
                        const SizedBox(width: 8),
                        Text(m.team1.shortName, style: const TextStyle(fontWeight: FontWeight.w800)),
                        const Padding(
                          padding: EdgeInsets.symmetric(horizontal: 10),
                          child: Text('vs', style: TextStyle(color: AppColors.textSecondary)),
                        ),
                        TeamFlag(team: m.team2, size: 36),
                        const SizedBox(width: 8),
                        Text(m.team2.shortName, style: const TextStyle(fontWeight: FontWeight.w800)),
                        const Spacer(),
                        const Icon(Icons.chevron_right, color: AppColors.primary),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      'Starts ${Formatters.date(m.startTime)} at ${Formatters.time(m.startTime)} • ${m.venue}',
                      style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _MyPredictionsList extends StatelessWidget {
  const _MyPredictionsList({
    required this.predictions,
    required this.onRefresh,
  });

  final List<PredictionRecord> predictions;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    if (!AppServices.backend.isLoggedIn) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const PlaceholderView(
                icon: Icons.lock_outline,
                title: 'Sign in to view predictions',
                message: 'Your submitted picks and earned points appear here.',
              ),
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
      );
    }

    if (predictions.isEmpty) {
      return RefreshIndicator(
        onRefresh: onRefresh,
        child: ListView(
          children: const [
            SizedBox(height: 80),
            PlaceholderView(
              icon: Icons.analytics_outlined,
              title: 'No predictions yet',
              message: 'Pick an upcoming match to make your first prediction!',
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      color: AppColors.primary,
      onRefresh: onRefresh,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: predictions.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, i) {
          final p = predictions[i];
          return Card(
            child: ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              title: Text(
                '${p.matchTitle} • ${p.type.label}',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const SizedBox(height: 4),
                  Text(
                    p.targetPlayerName != null
                        ? 'Pick: ${p.targetPlayerName} (${p.predictedValue})'
                        : 'Pick: ${p.predictedValue}',
                  ),
                  if (p.scoringBreakdown != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 4),
                      child: Text(
                        p.scoringBreakdown!,
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppColors.primaryDark,
                        ),
                      ),
                    ),
                ],
              ),
              trailing: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: p.isEvaluated ? AppColors.primarySoft : AppColors.completedSoft,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  p.isEvaluated ? '+${p.pointsAwarded ?? 0} pts' : 'Pending',
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 12,
                    color: p.isEvaluated ? AppColors.primaryDark : AppColors.textSecondary,
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
