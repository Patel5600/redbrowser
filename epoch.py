"""Extract numbers and identifiers from the fixed Epoch AI distribution. No file extraction."""
import csv
import io
import json
import math
import urllib.request
import zipfile

SUITES = {
    'gpqa_diamond': 'GPQA Diamond', 'otis_mock_aime_2024_2025': 'OTIS Mock AIME',
    'swe_bench_verified': 'SWE-bench Verified', 'simpleqa_verified': 'SimpleQA Verified',
    'math_level_5': 'MATH Level 5', 'frontiermath_tiers_1_3_v2': 'FrontierMath 1–3 v2',
    'frontiermath_tier_4_v2': 'FrontierMath 4 v2', 'chess_puzzles': 'Chess puzzles',
    'mystery_game_puzzles': 'Mystery Game', 'mirrorcode': 'MirrorCode'
}


def read_epoch():
    url = 'https://epoch.ai/data/benchmark_data.zip'
    with urllib.request.urlopen(url, timeout=30) as response:
        if response.url != url:
            raise ValueError('Unexpected archive URL')
        payload = response.read(16_000_001)
    if len(payload) > 16_000_000:
        raise ValueError('Archive too large')
    archive = zipfile.ZipFile(io.BytesIO(payload))

    def table(file):
        with archive.open(file+'.csv') as stream:
            raw = stream.read(5_000_001)
            if len(raw) > 5_000_000:
                raise ValueError('Table too large')
            return list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))

    mapping = {r['model_version']: r['model_group'] for r in table('model_metadata') if r['model_version']}
    models = []
    for r in table('epoch_capabilities_index/eci_scores'):
        models.append(dict(id=r['Model'], name=r['Display name'] or r['Model'],
                           org=r['Organization'] or 'Unlisted', day=r['date'], avg=float(r['eci']),
                           low=float(r['eci_ci_low']) if r['eci_ci_low'] else None,
                           high=float(r['eci_ci_high']) if r['eci_ci_high'] else None,
                           tag=r['Accessibility group'] or 'Other'))
    runs = []
    for key, name in SUITES.items():
        for r in table(key):
            version = r['Model version']
            score = float(r['mean_score'])
            if not math.isfinite(score) or not 0 <= score <= 1:
                raise ValueError('Score outside range for '+key)
            runs.append(dict(id=key+'/'+version+'@'+str(r['id']), name=version, tag=name,
                             model=mapping.get(version) or '', day=r['Release date'],
                             org=r['Organization'] or 'Unlisted', score=round(score*100, 4)))
    return dict(rows=models, runs=runs)


if __name__ == '__main__':
    print(json.dumps(read_epoch(), allow_nan=False))
