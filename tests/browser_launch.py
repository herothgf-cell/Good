"""Shared browser choice for the Python browser tests.

PW_BROWSER=webkit runs a test in WebKit (the engine of Safari on iPad/iPhone, the child's devices).
The default stays Chromium, using CHROMIUM_PATH when it is set."""
import os, shutil

def launch(pw):
    if os.environ.get('PW_BROWSER','chromium')=='webkit':
        return pw.webkit.launch(headless=True)
    executable=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    return pw.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox'])
