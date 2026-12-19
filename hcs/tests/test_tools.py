import sys, json, random, tempfile, pathlib, unittest
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / 'tools'))
import backtest, ingest
class T(unittest.TestCase):
    def test_refuses_few_years(self):
        self.assertEqual(backtest.run([{'year': y, 'pattern': 'P1', 'src_sha256': 'h', 'topic': 'a', 'n': 1} for y in (2020, 2021)])['status'], 'REFUSED')
    def test_refuses_few_test_years(self):
        self.assertEqual(backtest.run([{'year': y, 'pattern': 'P1', 'src_sha256': 'h', 'topic': 'a', 'n': 1} for y in range(2015, 2022)], min_years=5)['status'], 'REFUSED')  # 5 test years needed
    def test_domain_spoof(self):
        from urllib.parse import urlparse
        for bad in ('https://hpsc.gov.in.evil.com/x', 'https://evil.com/?a=.hpsc.gov.in'):
            h = urlparse(bad).hostname; self.assertFalse(any(h == d or h.endswith('.' + d) for d in ingest.OFFICIAL))
    def test_classify_no_substring_traps(self):
        self.assertNotEqual(ingest.classify('practice_set_2020.pdf'), 'advertisement')
    def test_no_leakage_signal(self):  # SYNTHETIC random data: a correct, leak-free method must be ~chance
        random.seed(1); rows = [{'year': y, 'pattern': 'P1', 'src_sha256': 'h', 'topic': f't{i}', 'n': random.randint(0, 5)} for y in range(2010, 2030) for i in range(20)]
        m = backtest.run(rows, k=5)['mean']; self.assertLess(abs(m['freq_baseline'] - m['random_topics_expected']), 0.12)
    def test_stable_topic_detected(self):  # SYNTHETIC: topic 'core' always heavy -> baseline should win
        rows = [{'year': y, 'pattern': 'P1', 'src_sha256': 'h', 'topic': t, 'n': 10 if t == 'core' else 1} for y in range(2015, 2025) for t in ('core', 'x', 'y', 'z')]
        self.assertGreater(backtest.run(rows, k=1)['mean']['freq_baseline'], 0.6)
    def test_classify(self):
        self.assertEqual(ingest.classify('HCS_Prelims_GS_2023.pdf'), 'prelims-gs'); self.assertEqual(ingest.classify('CSAT_2022.pdf'), 'csat')
        self.assertEqual(ingest.year('HCS_2023_key.pdf'), 2023); self.assertEqual(ingest.classify('answer_key_2022.pdf'), 'answer-key')
    def test_mixed_patterns_refused(self):
        rows = [{'year': y, 'pattern': 'P1' if y < 2020 else 'P2', 'src_sha256': 'h', 'topic': 'a', 'n': 1} for y in range(2010, 2030)]
        self.assertEqual(backtest.run(rows)['status'], 'REFUSED')
    def test_sealed_refused(self):
        rows = [{'year': y, 'pattern': 'P1', 'src_sha256': 'h', 'topic': t, 'n': 1} for y in range(2010, 2030) for t in 'abc']
        self.assertEqual(backtest.run(rows, sealed=[(2029, 'P1')])['status'], 'REFUSED')
    def test_frequency_fallback(self):
        self.assertIn('DESCRIPTIVE', backtest.frequency_report([{'year': 2020, 'pattern': 'P1', 'src_sha256': 'h', 'topic': 'a', 'n': 2}])['label'])
    def test_handmade_rows_refused(self):
        rows = [{'year': y, 'pattern': 'P1', 'topic': t, 'n': 1} for y in range(2010, 2030) for t in 'abc']
        self.assertEqual(backtest.run(rows)['status'], 'REFUSED')
if __name__ == '__main__': unittest.main()
