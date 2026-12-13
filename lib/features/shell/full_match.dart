import 'package:flutter/material.dart';
import '../../data/models/match.dart';
import '../../data/services/app_services.dart';

class FullMatch extends StatefulWidget {
  const FullMatch({super.key, required this.match, required this.builder});
  final Match match;
  final Widget Function(Match) builder;

  @override
  State<FullMatch> createState() => _FullMatchState();
}

class _FullMatchState extends State<FullMatch> {
  late final Future<Match?> _future =
      AppServices.matches.getMatchById(widget.match.id);

  @override
  Widget build(BuildContext context) => FutureBuilder<Match?>(
        future: _future,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return const Scaffold(
                body: Center(child: CircularProgressIndicator()));
          }
          return widget.builder(snap.data ?? widget.match);
        },
      );
}