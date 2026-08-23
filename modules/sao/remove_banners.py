import re
from pathlib import Path

dashboard_path = Path(__file__).resolve().with_name('cmodel_emc_dashboard.html')
with dashboard_path.open('r', encoding='utf-8') as f:
    html = f.read()

# Delete Part banners
banner_pattern = re.compile(r'<div style="background: linear-gradient\(135deg.*?</p>\s*</div>\s*', re.DOTALL)
html = banner_pattern.sub('', html)

with dashboard_path.open('w', encoding='utf-8') as f:
    f.write(html)

print("Removed all Part banners successfully.")
