import base64
import gzip
import json
from pathlib import Path

import streamlit as st


ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"


@st.cache_resource
def prepare_dashboard():
    dashboard = (STATIC / "index.html").read_text(encoding="utf-8")
    data_root = ROOT / "public" / "data"
    files = {
        path.relative_to(data_root).as_posix(): base64.b64encode(
            gzip.compress(path.read_bytes())
        ).decode("ascii")
        for path in data_root.rglob("*.json")
    }
    payload = json.dumps(files).replace("<", "\\u003c")
    return dashboard.replace(
        "</head>",
        f'<script id="copc-data" type="application/json">{payload}</script></head>',
        1,
    )


st.set_page_config(page_title="SOROT | COPC-Pulse", layout="wide")
st.iframe(prepare_dashboard(), height=850)
