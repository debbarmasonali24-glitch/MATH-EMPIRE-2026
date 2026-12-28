/**
 * Comprehensive directory of Schools in Agartala & West Tripura
 * Supports automatic full-name completion on unique short forms AND
 * disambiguation chooser when similar short forms match multiple schools.
 */
export const AGARTALA_SCHOOLS = [
  { name: "Holy Cross School, Agartala", short: ["HCS", "HCSA", "HOLY CROSS"], board: "ICSE / ISC", area: "Durjoynagar" },
  { name: "Don Bosco School, Nandan Nagar, Agartala", short: ["DBS", "DBSN", "DON BOSCO"], board: "CBSE", area: "Nandan Nagar" },
  { name: "Auxilium Girls' School, Agartala", short: ["AGS", "AUXILIUM"], board: "ICSE", area: "Nandan Nagar" },
  { name: "Sri Krishna Mission School, Agartala", short: ["SKMS", "SKM", "KRISHNA MISSION"], board: "CBSE", area: "Indranagar" },
  { name: "Hindi Higher Secondary School, Agartala", short: ["HHSS", "HHS", "HINDI HS"], board: "TBSE / CBSE", area: "Abhoynagar" },
  { name: "Umakanta Academy, Agartala", short: ["UKA", "UMA", "UMAKANTA"], board: "TBSE", area: "Palace Compound" },
  { name: "Umakanta Academy English Medium, Agartala", short: ["UKAE", "UMAKANTA EM"], board: "CBSE", area: "Palace Compound" },
  { name: "Maharani Tulsibati Girls' Higher Secondary School, Agartala", short: ["MTB", "MTGHS", "TULSIBATI"], board: "TBSE", area: "Palace Compound" },
  { name: "Netaji Subhash Vidyaniketan, Agartala", short: ["NSV", "NSVN", "NETAJI"], board: "TBSE", area: "Netaji Chowmuhani" },
  { name: "Shishu Bihar Higher Secondary School, Agartala", short: ["SBHSS", "SBHS", "SB", "SHISHU BIHAR"], board: "TBSE / CBSE", area: "Palace Compound" },
  { name: "Kendriya Vidyalaya Kunjaban (KV No. 1), Agartala", short: ["KV", "KV1", "KVK", "KENDRIYA"], board: "CBSE", area: "Kunjaban" },
  { name: "Kendriya Vidyalaya ONGC (KV No. 2), Agartala", short: ["KV", "KV2", "KVO", "KV ONGC", "KENDRIYA"], board: "CBSE", area: "Badharghat ONGC" },
  { name: "Kendriya Vidyalaya NIT Agartala", short: ["KV", "KVN", "KV NIT", "KENDRIYA"], board: "CBSE", area: "Jirania / NIT" },
  { name: "Kendriya Vidyalaya Shalbagan (BSF), Agartala", short: ["KV", "KVS", "KV BSF", "KENDRIYA"], board: "CBSE", area: "Shalbagan" },
  { name: "Kendriya Vidyalaya Gokulnagar (BSF), Tripura", short: ["KV", "KVG", "KVB", "KENDRIYA"], board: "CBSE", area: "Gokulnagar" },
  { name: "Bhavan's Tripura Vidya Mandir, Agartala", short: ["BTVM", "BVM", "BHAVANS"], board: "CBSE", area: "Narsingarh" },
  { name: "Delhi Public School (DPS), Agartala", short: ["DPS", "DPSA"], board: "CBSE", area: "Mohanpur / Agartala" },
  { name: "Techno India Group Public School, Agartala", short: ["TIGPS", "TIG", "TECHNO INDIA"], board: "CBSE", area: "Maheshkhola" },
  { name: "Sri Sri Ravi Shankar Vidya Mandir, Agartala", short: ["SSRVM", "RSVM"], board: "CBSE", area: "Khowai Road / Agartala" },
  { name: "Pranavananda Vidyamandir, Agartala", short: ["PVM", "PRANAVANANDA"], board: "CBSE", area: "Pranabananda Ashram" },
  { name: "Ramakrishna Mission Vidyalaya, Viveknagar, Agartala", short: ["RKMV", "RKM", "RAMAKRISHNA"], board: "CBSE / TBSE", area: "Viveknagar" },
  { name: "Bodhjung Higher Secondary School, Agartala", short: ["BHSS", "BHS", "BODHJUNG"], board: "TBSE", area: "Bodhjung Chowmuhani" },
  { name: "Prachya Bharati Higher Secondary School, Agartala", short: ["PBHSS", "PBHS", "PB", "PRACHYA"], board: "TBSE", area: "Banamalipur" },
  { name: "Henry Derozio Academy, Agartala", short: ["HDA", "DEROZIO"], board: "CBSE", area: "Agartala" },
  { name: "Bijoy Kumar Girls' Higher Secondary School, Agartala", short: ["BKGHS", "BKGS", "BK", "BIJOY KUMAR"], board: "TBSE", area: "Krishna Nagar" },
  { name: "Bani Vidyapith Girls' Higher Secondary School, Agartala", short: ["BVGHS", "BVP", "BANI VIDYAPITH"], board: "TBSE", area: "Bani Vidyapith" },
  { name: "Badharghat Higher Secondary School, Agartala", short: ["BGHS", "BHS", "BADHARGHAT"], board: "TBSE", area: "Badharghat" },
  { name: "Arundhutinagar Higher Secondary School, Agartala", short: ["AHS", "ANHS", "ARUNDHUTINAGAR"], board: "TBSE", area: "Arundhutinagar" },
  { name: "Dhaleswar Higher Secondary School, Agartala", short: ["DHS", "DHSS", "DHALESWAR"], board: "TBSE", area: "Dhaleswar" },
  { name: "Ramesh English Medium Higher Secondary School, Agartala", short: ["REMS", "REMHSS", "RAMESH"], board: "CBSE / TBSE", area: "Udaipur / Agartala" },
  { name: "Tripura Public School, Agartala", short: ["TPS"], board: "CBSE", area: "Agartala" },
  { name: "St. Paul's School, Agartala", short: ["SPS", "ST PAULS"], board: "ICSE", area: "Anandanagar / Agartala" },
  { name: "St. Arnold's School, Agartala", short: ["SAS", "ST ARNOLDS"], board: "CBSE", area: "Khayerpur" },
  { name: "St. Xavier's School, Agartala", short: ["SXS", "ST XAVIERS"], board: "CBSE", area: "Pathaliaghat / Agartala" },
  { name: "Montfort School, Agartala", short: ["MFS", "MS", "MONTFORT"], board: "CBSE", area: "Champaknagar" },
  { name: "Kamini Kumar Singha Memorial HS School, Agartala", short: ["KKS", "KKSM"], board: "TBSE", area: "Melarmath" },
  { name: "Chhatra Bandhu Vidyalaya, Agartala", short: ["CBV", "CB"], board: "TBSE", area: "Banamalipur" },
  { name: "Vidyasagar Vidyabhavan Higher Secondary School, Agartala", short: ["VV", "VVB", "VIDYASAGAR"], board: "TBSE", area: "Dhaleswar" },
  { name: "Sukhhamoy Higher Secondary School, Agartala", short: ["SHSS", "SUKHAMOY"], board: "TBSE", area: "Agartala" },
  { name: "Bardowali Higher Secondary School, Agartala", short: ["BWHS", "BARDOWALI"], board: "TBSE", area: "Bardowali" },
  { name: "Ramthakur Sangha Vidyamandir, Agartala", short: ["RTSV", "RAMTHAKUR"], board: "TBSE", area: "Ramnagar" },
  { name: "Ramnagar Higher Secondary School, Agartala", short: ["RHS", "RHSS", "RAMNAGAR"], board: "TBSE", area: "Ramnagar" },
  { name: "Pallimangal Higher Secondary School, Agartala", short: ["PMHS", "PMHSS", "PALLIMANGAL"], board: "TBSE", area: "Indranagar" },
  { name: "Pratapgarh Higher Secondary School, Agartala", short: ["PGHS", "PRATAPGARH"], board: "TBSE", area: "Pratapgarh" },
  { name: "Abhoynagar Higher Secondary School, Agartala", short: ["ANSS", "ABHOYNAGAR"], board: "TBSE", area: "Abhoynagar" },
  { name: "Kunjaban High School, Agartala", short: ["KHS", "KUNJABAN"], board: "TBSE", area: "Kunjaban" },
  { name: "Jawahar Navodaya Vidyalaya, West Tripura", short: ["JNV", "NAVODAYA"], board: "CBSE", area: "Khowai / West Tripura" },
  { name: "Agartala Gurukul Academy", short: ["AGA", "GURUKUL"], board: "CBSE", area: "Agartala" },
  { name: "Anandamarga Vidyalaya, Agartala", short: ["AMV", "ANANDAMARGA"], board: "TBSE", area: "Agartala" },
  { name: "Swami Vivekananda Academy, Agartala", short: ["SVA", "SVS"], board: "TBSE / CBSE", area: "Agartala" },
  { name: "Maharaja Bir Bikram Memorial Academy, Agartala", short: ["MBB", "MBBA"], board: "TBSE", area: "College Tilla" },
  { name: "Satyapriya Girls' Higher Secondary School, Agartala", short: ["SPGHS", "SATYAPRIYA"], board: "TBSE", area: "Agartala" },
  { name: "Kalyani Higher Secondary School, Agartala", short: ["KLY", "KALYANI"], board: "TBSE", area: "Agartala" },
];

export function matchAgartalaSchools(rawInput) {
  const q = String(rawInput || "").trim().toUpperCase();
  if (!q || q.length < 2) return { matches: [], exactShortMatches: [] };

  const cleanQ = q.replace(/[^A-Z0-9 ]/g, "").trim();
  const exactShortMatches = AGARTALA_SCHOOLS.filter((s) =>
    s.short.some((code) => code === cleanQ)
  );

  const matches = AGARTALA_SCHOOLS.filter((s) => {
    const inShort = s.short.some((code) => code.includes(cleanQ) || cleanQ.startsWith(code));
    const inName = s.name.toUpperCase().includes(q) || s.area.toUpperCase().includes(q);
    return inShort || inName;
  });

  return { matches, exactShortMatches };
}
