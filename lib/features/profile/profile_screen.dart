import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/placeholder_view.dart';
import '../../data/models/app_models.dart';
import '../../data/services/app_services.dart';
import '../admin/admin_screen.dart';
import '../auth/login_screen.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  Future<UserProfileData>? _profileFuture;

  @override
  void initState() {
    super.initState();
    AppServices.backend.userNotifier.addListener(_onAuthChanged);
    if (AppServices.backend.isLoggedIn) {
      _profileFuture = AppServices.backend.getProfile();
    }
  }

  @override
  void dispose() {
    AppServices.backend.userNotifier.removeListener(_onAuthChanged);
    super.dispose();
  }

  void _onAuthChanged() {
    if (!mounted) return;
    setState(() {
      _profileFuture = AppServices.backend.isLoggedIn
          ? AppServices.backend.getProfile()
          : null;
    });
  }

  Future<void> _refresh() async {
    if (!AppServices.backend.isLoggedIn) return;
    final next = AppServices.backend.getProfile();
    setState(() {
      _profileFuture = next;
    });
    await next;
  }

  void _logout() {
    AppServices.backend.logout();
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
      (_) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = AppServices.backend.currentUser;
    if (user == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Profile')),
        body: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            const SizedBox(height: 24),
            const PlaceholderView(
              icon: Icons.person_outline,
              title: 'Guest User',
              message:
                  'Sign in or register to track your points, prediction history, and monthly ranking.',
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
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Profile')),
      body: FutureBuilder<UserProfileData>(
        future: _profileFuture,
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
                  title: 'Could not load profile',
                  message: 'Check your connection and try again.',
                ),
                TextButton(onPressed: _refresh, child: const Text('Retry')),
              ],
            );
          }

          final profile = snapshot.data!;
          final u = profile.user;

          return RefreshIndicator(
            color: AppColors.primary,
            onRefresh: _refresh,
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                const SizedBox(height: 6),
                Center(
                  child: CircleAvatar(
                    radius: 38,
                    backgroundColor: AppColors.primarySoft,
                    child: Text(
                      u.username.isNotEmpty ? u.username[0].toUpperCase() : 'W',
                      style: const TextStyle(
                        fontSize: 28,
                        fontWeight: FontWeight.w800,
                        color: AppColors.primaryDark,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  u.username,
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 2),
                Text(
                  '${u.email} • ${u.country}',
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: AppColors.textSecondary, fontSize: 13),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: _StatCard(
                        label: 'Total Points',
                        value: '${u.totalPoints}',
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _StatCard(
                        label: 'Month (${profile.activeMonth})',
                        value: '${profile.monthlyPoints} pts',
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _StatCard(
                        label: 'Monthly Rank',
                        value: profile.monthlyRank != null ? '#${profile.monthlyRank}' : '-',
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Card(
                  child: Column(
                    children: [
                      _InfoRow(icon: Icons.phone_outlined, label: 'Mobile', value: u.mobileNumber),
                      const Divider(),
                      _InfoRow(icon: Icons.public_outlined, label: 'Country', value: u.country),
                      const Divider(),
                      _InfoRow(
                        icon: Icons.verified_user_outlined,
                        label: 'Account Role',
                        value: u.isAdmin ? 'Administrator' : 'Predictor',
                      ),
                    ],
                  ),
                ),
                if (u.isAdmin) ...[
                  const SizedBox(height: 14),
                  ElevatedButton.icon(
                    onPressed: () async {
                      await Navigator.of(context).push(
                        MaterialPageRoute(builder: (_) => const AdminScreen()),
                      );
                      await _refresh();
                    },
                    icon: const Icon(Icons.admin_panel_settings_outlined),
                    label: const Text('Open Admin Console'),
                  ),
                ],
                if (profile.rewards.isNotEmpty) ...[
                  const SizedBox(height: 18),
                  const Text(
                    'Monthly Ticket Rewards Won',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 8),
                  for (final r in profile.rewards) ...[
                    Card(
                      child: ListTile(
                        leading: const Icon(
                          Icons.confirmation_number_outlined,
                          color: AppColors.primary,
                        ),
                        title: Text(
                          '${r.monthKey} • Rank #${r.finalRank} (${r.rewardTier} Ticket)',
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                        subtitle: Text(
                          '${r.eligibleSeries} (${r.seriesCountry})\nStatus: ${r.statusLabel}'
                          '${r.deliveryReference != null && r.deliveryReference!.isNotEmpty ? ' • Ref: ${r.deliveryReference}' : ''}',
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                  ],
                ],
                const SizedBox(height: 18),
                const Text(
                  'Prediction History',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 8),
                if (profile.predictionHistory.isEmpty)
                  const Card(
                    child: Padding(
                      padding: EdgeInsets.all(16),
                      child: Text(
                        'No predictions submitted yet. Head to Predict to enter!',
                        style: TextStyle(color: AppColors.textSecondary),
                      ),
                    ),
                  )
                else
                  Card(
                    child: Column(
                      children: [
                        for (var i = 0; i < profile.predictionHistory.length; i++) ...[
                          if (i > 0) const Divider(),
                          ListTile(
                            title: Text(
                              '${profile.predictionHistory[i].matchTitle} • ${profile.predictionHistory[i].type.label}',
                              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                            ),
                            subtitle: Text(
                              profile.predictionHistory[i].scoringBreakdown ??
                                  'Pick: ${profile.predictionHistory[i].predictedValue} (${profile.predictionHistory[i].status})',
                              style: const TextStyle(fontSize: 12),
                            ),
                            trailing: Text(
                              profile.predictionHistory[i].isEvaluated
                                  ? '+${profile.predictionHistory[i].pointsAwarded ?? 0}'
                                  : 'Pending',
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                color: profile.predictionHistory[i].isEvaluated
                                    ? AppColors.primaryDark
                                    : AppColors.textSecondary,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                const SizedBox(height: 18),
                OutlinedButton.icon(
                  onPressed: _logout,
                  icon: const Icon(Icons.logout),
                  label: const Text('Log out'),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  const _StatCard({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppTheme.radiusSmall),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        children: [
          Text(
            value,
            style: const TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w800,
              color: AppColors.primaryDark,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            label,
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
          ),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.icon,
    required this.label,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      leading: Icon(icon, color: AppColors.primary),
      title: Text(label, style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
      trailing: Text(value, style: const TextStyle(fontWeight: FontWeight.w600)),
    );
  }
}
