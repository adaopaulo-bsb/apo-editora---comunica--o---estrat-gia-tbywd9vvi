import importlib.util
import json
import os
from pathlib import Path
import subprocess
import tempfile
import threading
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("ponte", ROOT / "tools" / "ponte_apo.py")
ponte = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ponte)

def sample():
    code = "const p=require('./pocketbase/hooks/lib/apo_audio.js').buildPlan('Primeiro bloco.\\n\\nSegundo bloco.', '[softly]'); p.plan_id='abcdefghijklmno'; console.log(JSON.stringify(p))"
    return json.loads(subprocess.check_output(["node", "-e", code], cwd=ROOT))

class TestPonte(unittest.TestCase):
    def test_plan_export_read(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "plan.json"
            p = sample()
            path.write_text(json.dumps(p), encoding="utf-8")
            self.assertEqual(ponte.read_plan(path), p)
            p["items"][0]["text"] = "alterado"
            path.write_text(json.dumps(p), encoding="utf-8")
            with self.assertRaises(RuntimeError):
                ponte.read_plan(path)

    @unittest.skipUnless(os.getenv("APO_TEST_LAB"), "Defina caminho para uma cópia do lab.py 1.2.1")
    def test_real_local_lab_simulation_only(self):
        spec = importlib.util.spec_from_file_location("lab", os.environ["APO_TEST_LAB"])
        lab = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(lab)
        with tempfile.TemporaryDirectory() as tmp:
            lab.BASE = Path(tmp)
            lab.DB = lab.BASE / "fake.sqlite3"
            lab.AUDIO = lab.BASE / "audios"
            lab.VOICE = "A" * 20  # nunca usa o Voice ID de produção
            lab.MODEL = "eleven_v4"
            (lab.BASE / "interface.html").write_text('const token="__TOKEN__"', encoding="utf-8")
            calls = []
            def forbidden(*args, **kwargs):
                calls.append(True)
                raise AssertionError("Rede ElevenLabs proibida")
            lab.api = forbidden
            server = lab.ThreadingHTTPServer(("127.0.0.1", 0), lab.Handler)
            th = threading.Thread(target=server.serve_forever, daemon=True)
            th.start()
            old = ponte.URL
            ponte.URL = "http://127.0.0.1:" + str(server.server_port)
            try:
                p=sample()
                out=Path(tmp)/"out"
                self.assertEqual(ponte.run(p, ponte.Local(), out, pause=lambda _: threading.Event().wait(.05)),0)
                h=lab.history()
                self.assertEqual(h["reserved"],0)
                self.assertEqual(len(h["runs"]),2)
                self.assertTrue(all(r["mode"]=="simulado" and r["status"]=="simulado" for r in h["runs"]))
                self.assertFalse(out.exists())
                self.assertFalse(lab.AUDIO.exists())
                self.assertEqual(calls,[])
                with self.assertRaisesRegex(RuntimeError, "já registrado"):
                    ponte.run(p, ponte.Local(), out)
                self.assertEqual(len(lab.history()["runs"]),2)
            finally:
                ponte.URL=old
                server.shutdown(); server.server_close(); th.join(timeout=2)

if __name__ == "__main__":
    unittest.main()
