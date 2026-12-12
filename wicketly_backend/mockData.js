const TEAMS = {
  ind: { id: 'ind', name: 'India', shortName: 'IND', flagCode: 'IN', colorValue: 0xFF15803D },
  pak: { id: 'pak', name: 'Pakistan', shortName: 'PAK', flagCode: 'PK', colorValue: 0xFF15803D },
  aus: { id: 'aus', name: 'Australia', shortName: 'AUS', flagCode: 'AU', colorValue: 0xFF15803D },
  eng: { id: 'eng', name: 'England', shortName: 'ENG', flagCode: 'GB-ENG', colorValue: 0xFF15803D },
  sa: { id: 'sa', name: 'South Africa', shortName: 'SA', flagCode: 'ZA', colorValue: 0xFF15803D },
  nz: { id: 'nz', name: 'New Zealand', shortName: 'NZ', flagCode: 'NZ', colorValue: 0xFF15803D },
  sl: { id: 'sl', name: 'Sri Lanka', shortName: 'SL', flagCode: 'LK', colorValue: 0xFF15803D },
  ban: { id: 'ban', name: 'Bangladesh', shortName: 'BAN', flagCode: 'BD', colorValue: 0xFF15803D },
  wi: { id: 'wi', name: 'West Indies', shortName: 'WI', flagCode: null, colorValue: 0xFF7B1E3A },
};

function bat(playerName, runs, balls, fours, sixes, dismissal = null, onStrike = false) {
  return { playerName, runs, balls, fours, sixes, dismissal, onStrike };
}

function bowl(playerName, overs, extraBalls, maidens, runs, wickets, isBowling = false) {
  return {
    playerName,
    balls: overs * 6 + extraBalls,
    maidens,
    runs,
    wickets,
    isBowling,
  };
}

function player(name, role, isCaptain = false) {
  return { name, role, isCaptain };
}

function buildMockMatches(now = new Date()) {
  const isoOffset = (hours) => new Date(now.getTime() + hours * 3600 * 1000).toISOString();

  const indVsPak = {
    id: 'ind-pak-t20wc',
    series: 'ICC T20 World Cup 2026',
    stage: 'Group Stage',
    format: 't20',
    status: 'live',
    team1: TEAMS.ind,
    team2: TEAMS.pak,
    startTime: isoOffset(-3.2),
    venue: 'R. Premadasa Stadium, Colombo',
    country: 'Sri Lanka',
    toss: 'Pakistan won the toss and elected to bat',
    result: null,
    winningTeamId: null,
    umpires: ['Richard Illingworth', 'Kumar Dharmasena', 'Chris Gaffaney (TV)'],
    innings: [
      {
        battingTeam: TEAMS.pak,
        runs: 190,
        wickets: 7,
        balls: 120,
        batting: [
          bat('Saim Ayub', 24, 16, 3, 1, 'c Tilak Varma b Bumrah'),
          bat('Mohammad Rizwan', 41, 32, 4, 1, 'c Samson b Kuldeep Yadav'),
          bat('Babar Azam', 38, 27, 4, 1, 'st Samson b Varun Chakravarthy'),
          bat('Fakhar Zaman', 31, 17, 2, 3, 'c Hardik Pandya b Axar Patel'),
          bat('Salman Ali Agha', 18, 11, 1, 1, 'run out (Tilak Varma)'),
          bat('Khushdil Shah', 12, 8, 1, 1, 'c Abhishek Sharma b Bumrah'),
          bat('Shadab Khan', 9, 5, 1, 0, 'b Hardik Pandya'),
          bat('Mohammad Nawaz', 6, 3, 1, 0),
          bat('Shaheen Afridi', 2, 1, 0, 0),
        ],
        extras: { byes: 0, legByes: 2, wides: 6, noBalls: 1 },
        yetToBat: ['Haris Rauf', 'Abrar Ahmed'],
        bowling: [
          bowl('Jasprit Bumrah', 4, 0, 0, 28, 2),
          bowl('Hardik Pandya', 3, 0, 0, 34, 1),
          bowl('Axar Patel', 4, 0, 0, 36, 1),
          bowl('Kuldeep Yadav', 4, 0, 0, 41, 1),
          bowl('Varun Chakravarthy', 4, 0, 0, 33, 1),
          bowl('Shivam Dube', 1, 0, 0, 16, 0),
        ],
        overs: [],
        partnership: null,
      },
      {
        battingTeam: TEAMS.ind,
        runs: 178,
        wickets: 4,
        balls: 110,
        batting: [
          bat('Abhishek Sharma', 32, 14, 4, 2, 'c Shaheen Afridi b Haris Rauf'),
          bat('Shubman Gill', 27, 22, 3, 0, 'c Babar Azam b Abrar Ahmed'),
          bat('Suryakumar Yadav', 46, 28, 5, 2, 'c Fakhar Zaman b Haris Rauf'),
          bat('Tilak Varma', 21, 17, 2, 0, 'lbw b Abrar Ahmed'),
          bat('Hardik Pandya', 33, 19, 2, 2, null, true),
          bat('Sanju Samson', 13, 10, 1, 0),
        ],
        extras: { byes: 0, legByes: 1, wides: 4, noBalls: 1 },
        yetToBat: ['Shivam Dube', 'Axar Patel', 'Kuldeep Yadav', 'Jasprit Bumrah', 'Varun Chakravarthy'],
        bowling: [
          bowl('Shaheen Afridi', 4, 0, 0, 35, 0),
          bowl('Haris Rauf', 3, 2, 0, 38, 2, true),
          bowl('Abrar Ahmed', 4, 0, 0, 29, 2),
          bowl('Mohammad Nawaz', 3, 0, 0, 30, 0),
          bowl('Shadab Khan', 3, 0, 0, 31, 0),
          bowl('Saim Ayub', 1, 0, 0, 14, 0),
        ],
        partnership: { runs: 48, balls: 29 },
        overs: [
          { number: 15, bowler: 'Shadab Khan', balls: ['1', '4', '1', '1', '0', '1'] },
          { number: 16, bowler: 'Abrar Ahmed', balls: ['1', '0', '1', '6', '1', '1'] },
          { number: 17, bowler: 'Mohammad Nawaz', balls: ['1', '1', '4', '0', '1', '2'] },
          { number: 18, bowler: 'Shaheen Afridi', balls: ['1', '6', '1', 'Wd', '2', '1', '0'] },
          { number: 19, bowler: 'Haris Rauf', balls: ['1', '4'] },
        ],
      },
    ],
    team1Squad: [
      player('Abhishek Sharma', 'batter'),
      player('Shubman Gill', 'batter'),
      player('Suryakumar Yadav', 'batter', true),
      player('Tilak Varma', 'batter'),
      player('Sanju Samson', 'wicketKeeper'),
      player('Hardik Pandya', 'allRounder'),
      player('Shivam Dube', 'allRounder'),
      player('Axar Patel', 'allRounder'),
      player('Kuldeep Yadav', 'bowler'),
      player('Jasprit Bumrah', 'bowler'),
      player('Varun Chakravarthy', 'bowler'),
    ],
    team2Squad: [
      player('Saim Ayub', 'batter'),
      player('Mohammad Rizwan', 'wicketKeeper'),
      player('Babar Azam', 'batter'),
      player('Fakhar Zaman', 'batter'),
      player('Salman Ali Agha', 'allRounder', true),
      player('Khushdil Shah', 'allRounder'),
      player('Shadab Khan', 'allRounder'),
      player('Mohammad Nawaz', 'allRounder'),
      player('Shaheen Afridi', 'bowler'),
      player('Haris Rauf', 'bowler'),
      player('Abrar Ahmed', 'bowler'),
    ],
  };

  const saVsNz = {
    id: 'sa-nz-odi2',
    series: 'New Zealand tour of South Africa',
    stage: '2nd ODI',
    format: 'odi',
    status: 'live',
    team1: TEAMS.sa,
    team2: TEAMS.nz,
    startTime: isoOffset(-2.3),
    venue: 'Kingsmead, Durban',
    country: 'South Africa',
    toss: 'New Zealand won the toss and elected to field',
    result: null,
    winningTeamId: null,
    umpires: ['Adrian Holdstock', 'Paul Reiffel', 'Michael Gough (TV)'],
    innings: [
      {
        battingTeam: TEAMS.sa,
        runs: 168,
        wickets: 3,
        balls: 190,
        batting: [
          bat('Ryan Rickelton', 18, 24, 3, 0, 'c Latham b Henry'),
          bat('Aiden Markram', 64, 71, 7, 1, 'c Phillips b Santner'),
          bat('Temba Bavuma', 52, 58, 5, 0, null, true),
          bat('Rassie van der Dussen', 11, 16, 1, 0, 'lbw b Santner'),
          bat('Tristan Stubbs', 15, 21, 1, 1),
        ],
        extras: { byes: 0, legByes: 3, wides: 5, noBalls: 0 },
        yetToBat: ['David Miller', 'Marco Jansen', 'Keshav Maharaj', 'Kagiso Rabada', 'Lungi Ngidi', 'Tabraiz Shamsi'],
        bowling: [
          bowl('Matt Henry', 7, 0, 1, 32, 1),
          bowl("Will O'Rourke", 6, 0, 0, 31, 0),
          bowl('Lockie Ferguson', 6, 0, 0, 38, 0),
          bowl('Mitchell Santner', 7, 0, 0, 29, 2),
          bowl('Michael Bracewell', 4, 4, 0, 24, 0, true),
          bowl('Rachin Ravindra', 1, 0, 0, 11, 0),
        ],
        partnership: { runs: 34, balls: 35 },
        overs: [
          { number: 29, bowler: 'Matt Henry', balls: ['1', '0', '0', '1', 'Wd', '2', '1'] },
          { number: 30, bowler: 'Michael Bracewell', balls: ['0', '1', '1', '4', '1', '1'] },
          { number: 31, bowler: 'Mitchell Santner', balls: ['1', '1', '0', '1', '2', '0'] },
          { number: 32, bowler: 'Michael Bracewell', balls: ['1', '0', '4', '1'] },
        ],
      },
    ],
    team1Squad: [
      player('Ryan Rickelton', 'wicketKeeper'),
      player('Aiden Markram', 'batter'),
      player('Temba Bavuma', 'batter', true),
      player('Rassie van der Dussen', 'batter'),
      player('Tristan Stubbs', 'batter'),
      player('David Miller', 'batter'),
      player('Marco Jansen', 'allRounder'),
      player('Keshav Maharaj', 'bowler'),
      player('Kagiso Rabada', 'bowler'),
      player('Lungi Ngidi', 'bowler'),
      player('Tabraiz Shamsi', 'bowler'),
    ],
    team2Squad: [
      player('Devon Conway', 'batter'),
      player('Rachin Ravindra', 'allRounder'),
      player('Kane Williamson', 'batter'),
      player('Daryl Mitchell', 'batter'),
      player('Tom Latham', 'wicketKeeper'),
      player('Glenn Phillips', 'allRounder'),
      player('Mitchell Santner', 'allRounder', true),
      player('Michael Bracewell', 'allRounder'),
      player('Matt Henry', 'bowler'),
      player('Lockie Ferguson', 'bowler'),
      player("Will O'Rourke", 'bowler'),
    ],
  };

  const ausVsEng = {
    id: 'aus-eng-odi1',
    series: 'England tour of Australia ODI Series',
    stage: '1st ODI',
    format: 'odi',
    status: 'upcoming',
    team1: TEAMS.aus,
    team2: TEAMS.eng,
    startTime: isoOffset(18),
    venue: 'Perth Stadium, Perth',
    country: 'Australia',
    toss: null,
    result: null,
    winningTeamId: null,
    umpires: ['Rod Tucker', 'Paul Wilson', 'Sharafuddoula (TV)'],
    innings: [],
    team1Squad: [
      player('Travis Head', 'batter'),
      player('Mitchell Marsh', 'allRounder', true),
      player('Steve Smith', 'batter'),
      player('Marnus Labuschagne', 'batter'),
      player('Josh Inglis', 'wicketKeeper'),
      player('Glenn Maxwell', 'allRounder'),
      player('Cameron Green', 'allRounder'),
      player('Pat Cummins', 'bowler'),
      player('Mitchell Starc', 'bowler'),
      player('Adam Zampa', 'bowler'),
      player('Josh Hazlewood', 'bowler'),
    ],
    team2Squad: [
      player('Ben Duckett', 'batter'),
      player('Jamie Smith', 'wicketKeeper'),
      player('Joe Root', 'batter'),
      player('Harry Brook', 'batter', true),
      player('Jos Buttler', 'wicketKeeper'),
      player('Jacob Bethell', 'allRounder'),
      player('Will Jacks', 'allRounder'),
      player('Brydon Carse', 'bowler'),
      player('Jofra Archer', 'bowler'),
      player('Adil Rashid', 'bowler'),
      player('Mark Wood', 'bowler'),
    ],
  };

  const slVsBan = {
    id: 'sl-ban-test2',
    series: 'Bangladesh tour of Sri Lanka Test Series',
    stage: '2nd Test',
    format: 'test',
    status: 'upcoming',
    team1: TEAMS.sl,
    team2: TEAMS.ban,
    startTime: isoOffset(48),
    venue: 'Galle International Stadium, Galle',
    country: 'Sri Lanka',
    toss: null,
    result: null,
    winningTeamId: null,
    umpires: ['Nitin Menon', 'Michael Gough', 'Richard Kettleborough (TV)'],
    innings: [],
    team1Squad: [
      player('Pathum Nissanka', 'batter'),
      player('Oshada Fernando', 'batter'),
      player('Dinesh Chandimal', 'batter'),
      player('Kamindu Mendis', 'allRounder'),
      player('Dhananjaya de Silva', 'allRounder', true),
      player('Kusal Mendis', 'wicketKeeper'),
      player('Milan Rathnayake', 'bowler'),
      player('Prabath Jayasuriya', 'bowler'),
      player('Asitha Fernando', 'bowler'),
      player('Vishwa Fernando', 'bowler'),
      player('Lahiru Kumara', 'bowler'),
    ],
    team2Squad: [
      player('Shadman Islam', 'batter'),
      player('Mahmudul Hasan Joy', 'batter'),
      player('Mominul Haque', 'batter'),
      player('Najmul Hossain Shanto', 'batter', true),
      player('Mushfiqur Rahim', 'batter'),
      player('Litton Das', 'wicketKeeper'),
      player('Mehidy Hasan Miraz', 'allRounder'),
      player('Taijul Islam', 'bowler'),
      player('Nahid Rana', 'bowler'),
      player('Hasan Mahmud', 'bowler'),
      player('Taskin Ahmed', 'bowler'),
    ],
  };

  const indVsNz = {
    id: 'ind-nz-t20-1',
    series: 'New Zealand tour of India T20I Series',
    stage: '1st T20I',
    format: 't20',
    status: 'upcoming',
    team1: TEAMS.ind,
    team2: TEAMS.nz,
    startTime: isoOffset(72),
    venue: 'Wankhede Stadium, Mumbai',
    country: 'India',
    toss: null,
    result: null,
    winningTeamId: null,
    umpires: ['Nitin Menon', 'Virender Sharma'],
    innings: [],
    team1Squad: [
      player('Abhishek Sharma', 'batter'),
      player('Sanju Samson', 'wicketKeeper'),
      player('Suryakumar Yadav', 'batter', true),
      player('Tilak Varma', 'batter'),
      player('Hardik Pandya', 'allRounder'),
      player('Rinku Singh', 'batter'),
      player('Axar Patel', 'allRounder'),
      player('Arshdeep Singh', 'bowler'),
      player('Jasprit Bumrah', 'bowler'),
      player('Varun Chakravarthy', 'bowler'),
      player('Ravi Bishnoi', 'bowler'),
    ],
    team2Squad: [
      player('Finn Allen', 'batter'),
      player('Devon Conway', 'wicketKeeper'),
      player('Rachin Ravindra', 'allRounder'),
      player('Daryl Mitchell', 'batter'),
      player('Glenn Phillips', 'allRounder'),
      player('Mark Chapman', 'batter'),
      player('Mitchell Santner', 'allRounder', true),
      player('Matt Henry', 'bowler'),
      player('Lockie Ferguson', 'bowler'),
      player('Ish Sodhi', 'bowler'),
      player('Jacob Duffy', 'bowler'),
    ],
  };

  const engVsWi = {
    id: 'eng-wi-t20i3',
    series: 'West Indies tour of England',
    stage: '3rd T20I',
    format: 't20',
    status: 'completed',
    team1: TEAMS.eng,
    team2: TEAMS.wi,
    startTime: isoOffset(-72),
    venue: 'Trent Bridge, Nottingham',
    country: 'England',
    toss: 'West Indies won the toss and elected to field',
    result: 'England won by 17 runs',
    winningTeamId: 'eng',
    umpires: ['Michael Gough', 'Alex Wharf', 'Joel Wilson (TV)'],
    innings: [
      {
        battingTeam: TEAMS.eng,
        runs: 204,
        wickets: 6,
        balls: 120,
        batting: [
          bat('Phil Salt', 48, 26, 6, 2, 'c Pooran b Shepherd'),
          bat('Jos Buttler', 27, 19, 3, 1, 'c Hope b Akeal Hosein'),
          bat('Jacob Bethell', 15, 12, 1, 1, 'b Motie'),
          bat('Harry Brook', 52, 30, 4, 3, 'c Rutherford b Alzarri Joseph'),
          bat('Liam Livingstone', 22, 14, 1, 2, 'c Chase b Shepherd'),
          bat('Sam Curran', 9, 8, 1, 0, 'run out (Hetmyer)'),
          bat('Will Jacks', 18, 9, 1, 1),
          bat('Brydon Carse', 4, 2, 0, 0),
        ],
        extras: { byes: 1, legByes: 2, wides: 5, noBalls: 1 },
        yetToBat: ['Jofra Archer', 'Adil Rashid', 'Saqib Mahmood'],
        bowling: [
          bowl('Alzarri Joseph', 4, 0, 0, 39, 1),
          bowl('Akeal Hosein', 4, 0, 0, 31, 1),
          bowl('Romario Shepherd', 4, 0, 0, 44, 2),
          bowl('Gudakesh Motie', 4, 0, 0, 36, 1),
          bowl('Jason Holder', 3, 0, 0, 33, 0),
          bowl('Roston Chase', 1, 0, 0, 18, 0),
        ],
        overs: [],
        partnership: null,
      },
      {
        battingTeam: TEAMS.wi,
        runs: 187,
        wickets: 9,
        balls: 120,
        batting: [
          bat('Brandon King', 31, 20, 4, 1, 'c Buttler b Archer'),
          bat('Shai Hope', 44, 29, 4, 2, 'c Brook b Rashid'),
          bat('Nicholas Pooran', 38, 22, 2, 3, 'c Salt b Carse'),
          bat('Shimron Hetmyer', 6, 7, 0, 0, 'lbw b Rashid'),
          bat('Sherfane Rutherford', 21, 13, 1, 2, 'c Jacks b Curran'),
          bat('Roston Chase', 8, 6, 1, 0, 'b Archer'),
          bat('Jason Holder', 12, 8, 0, 1, 'c Bethell b Mahmood'),
          bat('Romario Shepherd', 9, 6, 1, 0, 'c Livingstone b Archer'),
          bat('Akeal Hosein', 2, 3, 0, 0, 'run out (Brook)'),
          bat('Gudakesh Motie', 4, 4, 1, 0),
          bat('Alzarri Joseph', 1, 2, 0, 0),
        ],
        extras: { byes: 0, legByes: 3, wides: 7, noBalls: 1 },
        yetToBat: [],
        bowling: [
          bowl('Jofra Archer', 4, 0, 0, 29, 3),
          bowl('Saqib Mahmood', 4, 0, 0, 38, 1),
          bowl('Brydon Carse', 4, 0, 0, 41, 1),
          bowl('Adil Rashid', 4, 0, 0, 27, 2),
          bowl('Sam Curran', 3, 0, 0, 34, 1),
          bowl('Will Jacks', 1, 0, 0, 15, 0),
        ],
        overs: [],
        partnership: null,
      },
    ],
    team1Squad: [
      player('Phil Salt', 'batter'),
      player('Jos Buttler', 'wicketKeeper'),
      player('Jacob Bethell', 'allRounder'),
      player('Harry Brook', 'batter', true),
      player('Liam Livingstone', 'allRounder'),
      player('Sam Curran', 'allRounder'),
      player('Will Jacks', 'allRounder'),
      player('Brydon Carse', 'bowler'),
      player('Jofra Archer', 'bowler'),
      player('Adil Rashid', 'bowler'),
      player('Saqib Mahmood', 'bowler'),
    ],
    team2Squad: [
      player('Brandon King', 'batter'),
      player('Shai Hope', 'wicketKeeper', true),
      player('Nicholas Pooran', 'batter'),
      player('Shimron Hetmyer', 'batter'),
      player('Sherfane Rutherford', 'batter'),
      player('Roston Chase', 'allRounder'),
      player('Jason Holder', 'allRounder'),
      player('Romario Shepherd', 'allRounder'),
      player('Akeal Hosein', 'bowler'),
      player('Gudakesh Motie', 'bowler'),
      player('Alzarri Joseph', 'bowler'),
    ],
  };

  const pakVsAus = {
    id: 'pak-aus-t20i2',
    series: 'Australia tour of Pakistan',
    stage: '2nd T20I',
    format: 't20',
    status: 'completed',
    team1: TEAMS.pak,
    team2: TEAMS.aus,
    startTime: isoOffset(-48),
    venue: 'Gaddafi Stadium, Lahore',
    country: 'Pakistan',
    toss: 'Australia won the toss and elected to field',
    result: 'Australia won by 6 wickets (9 balls left)',
    winningTeamId: 'aus',
    umpires: ['Ahsan Raza', 'Joel Wilson', 'Sharfuddoula (TV)'],
    innings: [
      {
        battingTeam: TEAMS.pak,
        runs: 158,
        wickets: 8,
        balls: 120,
        batting: [
          bat('Saim Ayub', 12, 10, 2, 0, 'c Inglis b Hazlewood'),
          bat('Sahibzada Farhan', 34, 27, 3, 1, 'c Maxwell b Zampa'),
          bat('Mohammad Haris', 19, 14, 2, 1, 'b Starc'),
          bat('Fakhar Zaman', 28, 21, 2, 1, 'c Head b Zampa'),
          bat('Salman Ali Agha', 23, 19, 2, 0, 'c Green b Ellis'),
          bat('Hasan Nawaz', 7, 8, 0, 0, 'lbw b Maxwell'),
          bat('Khushdil Shah', 14, 10, 1, 1, 'c Marsh b Hazlewood'),
          bat('Faheem Ashraf', 6, 6, 0, 0, 'c Stoinis b Ellis'),
          bat('Shaheen Afridi', 3, 3, 0, 0),
          bat('Haris Rauf', 2, 2, 0, 0),
        ],
        extras: { byes: 0, legByes: 4, wides: 6, noBalls: 0 },
        yetToBat: ['Abrar Ahmed'],
        bowling: [
          bowl('Mitchell Starc', 4, 0, 0, 31, 1),
          bowl('Josh Hazlewood', 4, 0, 0, 27, 2),
          bowl('Nathan Ellis', 4, 0, 0, 35, 2),
          bowl('Adam Zampa', 4, 0, 0, 30, 2),
          bowl('Glenn Maxwell', 3, 0, 0, 22, 1),
          bowl('Marcus Stoinis', 1, 0, 0, 9, 0),
        ],
        overs: [],
        partnership: null,
      },
      {
        battingTeam: TEAMS.aus,
        runs: 161,
        wickets: 4,
        balls: 111,
        batting: [
          bat('Travis Head', 41, 22, 5, 2, 'c Fakhar Zaman b Shaheen Afridi'),
          bat('Mitchell Marsh', 26, 21, 2, 1, 'c Mohammad Haris b Abrar Ahmed'),
          bat('Josh Inglis', 37, 28, 4, 1, 'st Mohammad Haris b Abrar Ahmed'),
          bat('Cameron Green', 12, 11, 1, 0, 'c Salman Ali Agha b Haris Rauf'),
          bat('Glenn Maxwell', 24, 16, 1, 2),
          bat('Tim David', 14, 13, 1, 1),
        ],
        extras: { byes: 0, legByes: 2, wides: 4, noBalls: 1 },
        yetToBat: ['Marcus Stoinis', 'Nathan Ellis', 'Mitchell Starc', 'Adam Zampa', 'Josh Hazlewood'],
        bowling: [
          bowl('Shaheen Afridi', 4, 0, 0, 33, 1),
          bowl('Haris Rauf', 3, 3, 0, 37, 1),
          bowl('Abrar Ahmed', 4, 0, 0, 26, 2),
          bowl('Faheem Ashraf', 3, 0, 0, 28, 0),
          bowl('Saim Ayub', 2, 0, 0, 17, 0),
          bowl('Khushdil Shah', 2, 0, 0, 18, 0),
        ],
        overs: [],
        partnership: null,
      },
    ],
    team1Squad: [
      player('Saim Ayub', 'batter'),
      player('Sahibzada Farhan', 'batter'),
      player('Mohammad Haris', 'wicketKeeper'),
      player('Fakhar Zaman', 'batter'),
      player('Salman Ali Agha', 'allRounder', true),
      player('Hasan Nawaz', 'batter'),
      player('Khushdil Shah', 'allRounder'),
      player('Faheem Ashraf', 'allRounder'),
      player('Shaheen Afridi', 'bowler'),
      player('Haris Rauf', 'bowler'),
      player('Abrar Ahmed', 'bowler'),
    ],
    team2Squad: [
      player('Travis Head', 'batter'),
      player('Mitchell Marsh', 'allRounder', true),
      player('Josh Inglis', 'wicketKeeper'),
      player('Cameron Green', 'allRounder'),
      player('Glenn Maxwell', 'allRounder'),
      player('Tim David', 'batter'),
      player('Marcus Stoinis', 'allRounder'),
      player('Nathan Ellis', 'bowler'),
      player('Mitchell Starc', 'bowler'),
      player('Adam Zampa', 'bowler'),
      player('Josh Hazlewood', 'bowler'),
    ],
  };

  return [indVsPak, saVsNz, ausVsEng, slVsBan, indVsNz, engVsWi, pakVsAus];
}

function buildSimulatedResultForMatch(match, overrides = {}) {
  const team1 = match.team1;
  const team2 = match.team2;
  const winnerTeam =
    overrides.winningTeamId === team2.id ? team2 : team1;
  const loserTeam = winnerTeam.id === team1.id ? team2 : team1;

  const isT20 = match.format === 't20';
  const defaultTeam1Runs = isT20 ? 184 : 282;
  const defaultTeam2Runs = isT20 ? 176 : 265;

  const team1Runs = Number.isFinite(overrides.team1Runs)
    ? overrides.team1Runs
    : winnerTeam.id === team1.id
      ? defaultTeam1Runs
      : defaultTeam2Runs;
  const team2Runs = Number.isFinite(overrides.team2Runs)
    ? overrides.team2Runs
    : winnerTeam.id === team2.id
      ? defaultTeam1Runs
      : defaultTeam2Runs;

  const buildInnings = (battingTeam, battingSquad, bowlingSquad, totalRuns) => {
    const batters = battingSquad.slice(0, 6);
    const bowlers = bowlingSquad.filter((p) => p.role === 'bowler' || p.role === 'allRounder').slice(0, 5);
    const activeBowlers = bowlers.length > 0 ? bowlers : bowlingSquad.slice(-5);

    const batShares = [0.28, 0.22, 0.18, 0.14, 0.1, 0.05];
    const extrasWides = Math.max(2, Math.round(totalRuns * 0.03));
    let remaining = totalRuns - extrasWides;

    const batting = batters.map((p, idx) => {
      const overrideRuns =
        overrides.playerRuns && typeof overrides.playerRuns[p.name] === 'number'
          ? overrides.playerRuns[p.name]
          : null;
      const shareRuns = idx === batters.length - 1
        ? Math.max(0, remaining)
        : Math.min(remaining, overrideRuns !== null ? overrideRuns : Math.round(totalRuns * batShares[idx]));
      remaining = Math.max(0, remaining - shareRuns);
      const balls = Math.max(1, Math.round(shareRuns * (isT20 ? 0.72 : 0.95)));
      return bat(
        p.name,
        shareRuns,
        balls,
        Math.floor(shareRuns / 10),
        Math.floor(shareRuns / 24),
        idx < 4 ? `b ${activeBowlers[idx % activeBowlers.length]?.name || 'Bowler'}` : null
      );
    });

    const oversPerBowler = isT20 ? 4 : 10;
    let remainingConceded = totalRuns;
    const bowling = activeBowlers.map((p, idx) => {
      const wickets =
        overrides.topBowlerName === p.name
          ? 4
          : idx === 0
            ? 3
            : idx === 1
              ? 2
              : idx === 2
                ? 1
                : 0;
      const conceded = idx === activeBowlers.length - 1
        ? Math.max(0, remainingConceded)
        : Math.max(10, Math.round(totalRuns / activeBowlers.length));
      remainingConceded = Math.max(0, remainingConceded - conceded);
      return bowl(p.name, oversPerBowler, 0, idx === 0 ? 1 : 0, conceded, wickets);
    });

    return {
      battingTeam,
      runs: totalRuns,
      wickets: 4,
      balls: isT20 ? 120 : 300,
      batting,
      extras: { byes: 0, legByes: 0, wides: extrasWides, noBalls: 0 },
      yetToBat: battingSquad.slice(6).map((p) => p.name),
      bowling,
      overs: [],
      partnership: null,
    };
  };

  const inn1 = buildInnings(team1, match.team1Squad, match.team2Squad, team1Runs);
  const inn2 = buildInnings(team2, match.team2Squad, match.team1Squad, team2Runs);
  const margin = Math.abs(team1Runs - team2Runs);
  const result =
    overrides.result ||
    (team1Runs === team2Runs
      ? 'Match tied'
      : `${winnerTeam.name} won by ${margin} runs (Simulated vs ${loserTeam.shortName})`);

  return {
    status: 'completed',
    toss: match.toss || `${team1.name} won the toss and elected to bat`,
    result,
    winningTeamId: team1Runs === team2Runs ? null : winnerTeam.id,
    innings: [inn1, inn2],
  };
}

const UPCOMING_SERIES_CATALOG = [
  {
    id: 'series-ind-aus-2027',
    seriesName: 'Border-Gavaskar ODI & T20I Trophy',
    country: 'India',
    region: 'South Asia',
    startDate: '2027-01-18',
    venueCity: 'Mumbai, India',
  },
  {
    id: 'series-aus-sa-2027',
    seriesName: 'Australia vs South Africa Summer Series',
    country: 'Australia',
    region: 'Oceania',
    startDate: '2027-01-24',
    venueCity: 'Melbourne, Australia',
  },
  {
    id: 'series-eng-ind-2027',
    seriesName: 'England Home White-Ball Championship',
    country: 'England',
    region: 'Europe',
    startDate: '2027-02-05',
    venueCity: 'London, England',
  },
  {
    id: 'series-pak-nz-2027',
    seriesName: 'Pakistan Super Tri-Series',
    country: 'Pakistan',
    region: 'South Asia',
    startDate: '2027-01-29',
    venueCity: 'Lahore, Pakistan',
  },
  {
    id: 'series-sa-eng-2027',
    seriesName: 'SA20 & International Showcase',
    country: 'South Africa',
    region: 'Africa',
    startDate: '2027-01-22',
    venueCity: 'Cape Town, South Africa',
  },
  {
    id: 'series-nz-wi-2027',
    seriesName: 'New Zealand Summer T20I Series',
    country: 'New Zealand',
    region: 'Oceania',
    startDate: '2027-02-10',
    venueCity: 'Auckland, New Zealand',
  },
  {
    id: 'series-sl-pak-2027',
    seriesName: 'Lanka Premier International Cup',
    country: 'Sri Lanka',
    region: 'South Asia',
    startDate: '2027-02-14',
    venueCity: 'Colombo, Sri Lanka',
  },
  {
    id: 'series-ban-wi-2027',
    seriesName: 'Bangladesh Home T20I Series',
    country: 'Bangladesh',
    region: 'South Asia',
    startDate: '2027-02-12',
    venueCity: 'Dhaka, Bangladesh',
  },
  {
    id: 'series-usa-wi-2027',
    seriesName: 'North America Cricket Classic',
    country: 'USA',
    region: 'Americas',
    startDate: '2027-02-20',
    venueCity: 'Dallas, USA',
  },
  {
    id: 'series-uae-ilt20-2027',
    seriesName: 'Desert Champions Cup',
    country: 'UAE',
    region: 'Middle East',
    startDate: '2027-01-15',
    venueCity: 'Dubai, UAE',
  },
];

function toCricApiFormat(match) {
  return {
    id: match.id,
    name: `${match.team1.name} vs ${match.team2.name}, ${match.stage}`,
    matchType: match.format,
    status:
      match.result ||
      (match.status === 'live' ? match.toss || 'Match in progress' : 'Match starts soon'),
    venue: match.venue,
    date: match.startTime.slice(0, 10),
    dateTimeGMT: match.startTime,
    teams: [match.team1.name, match.team2.name],
    teamInfo: [
      { name: match.team1.name, shortname: match.team1.shortName },
      { name: match.team2.name, shortname: match.team2.shortName },
    ],
    score: (match.innings || []).map((inn) => ({
      r: inn.runs,
      w: inn.wickets,
      o: Number(`${Math.floor(inn.balls / 6)}.${inn.balls % 6}`),
      inning: `${inn.battingTeam.name} Inning`,
    })),
    matchStarted: match.status !== 'upcoming',
    matchEnded: match.status === 'completed',
    series: match.series,
  };
}

module.exports = {
  TEAMS,
  buildMockMatches,
  buildSimulatedResultForMatch,
  UPCOMING_SERIES_CATALOG,
  toCricApiFormat,
};
