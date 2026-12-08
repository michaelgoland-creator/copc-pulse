from pathlib import Path
from shutil import copytree

import streamlit as st


ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"


@st.cache_resource
def prepare_dashboard():
    dashboard = (STATIC / "index.html").read_text(encoding="utf-8")
    copytree(ROOT / "public" / "data", STATIC / "data", dirs_exist_ok=True)
    return dashboard


st.set_page_config(page_title="SOROT | COPC-Pulse", layout="wide")
st.iframe(prepare_dashboard(), height=850)
