"""以本機合成 HTTP 回覆測試錯誤分類。整個測試不接觸 Gemini。"""
import io
import json
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import server


class LabServerTests(unittest.TestCase):
    def test_failures(self):
        """實驗請求不應在後端悄悄重試或洩漏原始資料。"""
        with server.ThreadingHTTPServer(('127.0.0.1', 0), server.Handler) as http:
            url = 'http://127.0.0.1:' + str(http.server_port)
            threading.Thread(target=http.serve_forever, daemon=True).start()
            self.addCleanup(http.shutdown)
            headers = {'Content-Type': 'application/json', 'Origin': url, 'X-Tide-Lab': '1'}
            req = Request(url + '/api/chat', data=b'{"name":"Mara"}', headers=headers)
            with patch.object(server, 'KEY', 'mock'), patch.object(server, 'urlopen') as upstream:
                for err, status in [(TimeoutError(),502),(HTTPError(url,429,'',{'Retry-After':'12'},None),429),
                                    (HTTPError(url,503,'',{},None),503),(None,502)]:
                    upstream.reset_mock()
                    upstream.side_effect = err
                    upstream.return_value = io.BytesIO(b'invalid mock')
                    with self.assertRaises(HTTPError) as result:
                        urlopen(req)
                    self.assertEqual(result.exception.code, status)
                    data = json.load(result.exception)
                    self.assertNotIn('mock', str(data))
                    self.assertTrue(data['retryable'])
                    if status == 429:
                        self.assertEqual(data['retryAfter'],12)
                    self.assertEqual(upstream.call_count,1)


if __name__ == '__main__':
    unittest.main()
