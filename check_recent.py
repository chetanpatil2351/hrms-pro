import os
import time

repo_dir = r"C:\Users\Chetan Patil\Desktop\hrms-pro"
cutoff = time.time() - 86400 * 7 # last 7 days

recent_files = []
for root, dirs, files in os.walk(repo_dir):
    if any(ex in root for ex in ['node_modules', 'target', '.git']):
        continue
    for f in files:
        fp = os.path.join(root, f)
        try:
            mtime = os.path.getmtime(fp)
            if mtime > cutoff:
                recent_files.append((mtime, os.path.relpath(fp, repo_dir)))
        except Exception:
            pass

recent_files.sort(reverse=True)
for mtime, relpath in recent_files[:50]:
    tstr = time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(mtime))
    print(f"{tstr}: {relpath}")
