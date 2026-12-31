"""Tests for photo sorting in database.search_photos.

Run from backend/:  python3 -m unittest test_sort -v
Uses a throwaway SQLite database; no files on disk are touched.
"""
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import database  # noqa: E402


ROWS = [
    # id, filename, file_size, date_taken, type, duration
    ("p1", "IMG_0010.jpg", 100, "2024-01-10T10:00:00", "image", None),
    ("p2", "clip_b.mov", 900, "2024-03-01T10:00:00", "video", 30.0),
    ("p3", "Alpha.png", 50, "2023-12-01T10:00:00", "image", None),
    ("p4", "clip_a.mp4", 900, "2024-02-01T10:00:00", "video", 90.5),
    ("p5", "nodate.jpg", 400, None, "image", None),
]


class SortTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self.tmp.close()
        self._old_path = database.DB_PATH
        database.DB_PATH = self.tmp.name
        database.init_db()
        conn = database.get_db()
        for i, (pid, fn, size, date, typ, dur) in enumerate(ROWS):
            conn.execute(
                "INSERT INTO photos (id, filename, path, folder, type, file_size, "
                "date_taken, duration) VALUES (?,?,?,?,?,?,?,?)",
                (pid, fn, f"f/{fn}", "f", typ, size, date, dur),
            )
        conn.commit()
        conn.close()

    def tearDown(self):
        database.DB_PATH = self._old_path
        for suffix in ("", "-wal", "-shm"):
            p = self.tmp.name + suffix
            if os.path.exists(p):
                os.unlink(p)

    def ids(self, **kw):
        photos, _ = database.search_photos(**kw)
        return [p["id"] for p in photos]

    def test_default_is_newest_first_with_nulls_last(self):
        self.assertEqual(self.ids(), ["p2", "p4", "p1", "p3", "p5"])

    def test_date_ascending_keeps_undated_last(self):
        self.assertEqual(self.ids(sort="date", order="asc"), ["p3", "p1", "p4", "p2", "p5"])

    def test_size_descending_and_ascending(self):
        self.assertEqual(self.ids(sort="size", order="desc")[:2], ["p4", "p2"])
        self.assertEqual(self.ids(sort="size", order="asc")[0], "p3")

    def test_size_ties_use_stable_id_tiebreaker(self):
        self.assertEqual(self.ids(sort="size", order="desc", limit=2), ["p4", "p2"])

    def test_name_is_case_insensitive(self):
        # "Alpha.png" < "clip_a.mp4" < "clip_b.mov" < "IMG_0010.jpg" < "nodate.jpg"
        self.assertEqual(
            self.ids(sort="name", order="asc"),
            ["p3", "p4", "p2", "p1", "p5"],
        )

    def test_duration_descending_skips_images_without_duration(self):
        self.assertEqual(self.ids(sort="duration", order="desc")[:2], ["p4", "p2"])

    def test_type_sort_groups_types_and_uses_date_as_secondary(self):
        # images first ("image" < "video"), each group by date ascending, undated last
        self.assertEqual(self.ids(sort="type", order="asc"), ["p3", "p1", "p5", "p4", "p2"])
        self.assertEqual(self.ids(sort="type", order="desc"), ["p2", "p4", "p1", "p3", "p5"])

    def test_unknown_sort_falls_back_to_date(self):
        self.assertEqual(self.ids(sort="; DROP TABLE photos"), ["p2", "p4", "p1", "p3", "p5"])
        self.assertTrue(database.search_photos(limit=1)[0])

    def test_pagination_is_stable_across_pages(self):
        first = self.ids(sort="size", order="desc", limit=2, offset=0)
        second = self.ids(sort="size", order="desc", limit=2, offset=2)
        self.assertEqual(first + second, self.ids(sort="size", order="desc")[:4])
        self.assertFalse(set(first) & set(second))

    def test_filters_still_apply_with_sort(self):
        ids = self.ids(photo_type="video", sort="duration", order="desc")
        self.assertEqual(ids, ["p4", "p2"])


if __name__ == "__main__":
    unittest.main()
