#!/usr/bin/env python3
"""Luau syntax check for the Claude.ai mobile edition (added by the mobile edition, not in the original pack).

    python3 mobile_luau_check.py file.luau [more.lua ...]      # files or folders (searched for .lua/.luau)
    python3 mobile_luau_check.py --self-test

Two engines, reported honestly:
  * `luau-analyze` / `luau-compile` on PATH  -> real parser; only SyntaxError lines fail the check.
    (Roblox globals such as game, Instance, CFrame are NOT defined outside Studio, so type/global
    warnings from the real analyzer are ignored on purpose.)
  * otherwise a LITE heuristic: strings/comments aware block balance (function/if/do/repeat vs end/until)
    and bracket balance. It catches missing `end`, stray `end`, unclosed strings and brackets. It is NOT
    a compiler and cannot prove a file is valid Luau; a pass means "no structural problem found".
Exit code 0 = no problem found, 1 = problem found, 2 = usage error.
"""
import os
import re
import shutil
import subprocess
import sys

OPEN_EXPR_PREV = {"=", "(", ",", "{", "[", "return", "and", "or", "not", "..", "+", "-", "*", "/", "//", "%", "^",
                  "==", "~=", "<=", ">=", "in", "+=", "-=", "*=", "/=", "..=", "//=", "%=", "^="}
PAIRS = {")": "(", "]": "[", "}": "{"}


def tokenize(src):
    """Yield (kind, text, line). kind in word, sym, str. Comments are dropped; raises ValueError on unclosed string/comment."""
    i, n, line = 0, len(src), 1
    toks = []
    while i < n:
        c = src[i]
        if c == "\n":
            line += 1
            i += 1
        elif c in " \t\r":
            i += 1
        elif src.startswith("--", i):
            m = re.match(r"--\[(=*)\[", src[i:])
            if m:
                close = "]" + m.group(1) + "]"
                j = src.find(close, i + len(m.group(0)))
                if j < 0:
                    raise ValueError(f"line {line}: unclosed long comment")
                line += src.count("\n", i, j)
                i = j + len(close)
            else:
                j = src.find("\n", i)
                i = n if j < 0 else j
        elif c == "[" and re.match(r"\[=*\[", src[i:]):
            m = re.match(r"\[(=*)\[", src[i:])
            close = "]" + m.group(1) + "]"
            j = src.find(close, i + len(m.group(0)))
            if j < 0:
                raise ValueError(f"line {line}: unclosed long string")
            toks.append(("str", "[[...]]", line))
            line += src.count("\n", i, j)
            i = j + len(close)
        elif c in "'\"":
            q, j = c, i + 1
            while j < n and src[j] != q:
                if src[j] == "\\":
                    j += 1
                    if j < n and src[j] == "z":
                        pass
                if j < n and src[j] == "\n" and src[j - 1] != "\\":
                    raise ValueError(f"line {line}: unclosed string")
                j += 1
            if j >= n:
                raise ValueError(f"line {line}: unclosed string")
            line += src.count("\n", i, j)
            toks.append(("str", "'...'", line))
            i = j + 1
        elif c == "`":
            # interpolated string: scan to the closing backtick, skipping {expr} (may contain nested strings)
            j, depth = i + 1, 0
            while j < n:
                ch = src[j]
                if ch == "\\":
                    j += 2
                    continue
                if ch == "{":
                    depth += 1
                elif ch == "}" and depth:
                    depth -= 1
                elif ch == "`" and depth == 0:
                    break
                j += 1
            if j >= n:
                raise ValueError(f"line {line}: unclosed interpolated string")
            line += src.count("\n", i, j)
            toks.append(("str", "`...`", line))
            i = j + 1
        elif c.isalpha() or c == "_":
            m = re.match(r"[A-Za-z_][A-Za-z0-9_]*", src[i:])
            toks.append(("word", m.group(0), line))
            i += len(m.group(0))
        elif c.isdigit() or (c == "." and i + 1 < n and src[i + 1].isdigit()):
            m = re.match(r"0[xX][0-9a-fA-F_]+|0[bB][01_]+|[0-9][0-9_]*\.?[0-9_]*(?:[eE][+-]?[0-9]+)?|\.[0-9][0-9_]*(?:[eE][+-]?[0-9]+)?", src[i:])
            toks.append(("num", m.group(0), line))
            i += len(m.group(0))
        else:
            for sym in ("..=", "...", "//=", "==", "~=", "<=", ">=", "..", "+=", "-=", "*=", "/=", "%=", "^=", "//", "->", "::"):
                if src.startswith(sym, i):
                    toks.append(("sym", sym, line))
                    i += len(sym)
                    break
            else:
                toks.append(("sym", c, line))
                i += 1
    return toks


def lite_check(src):
    """Return a list of problem strings (empty = none found)."""
    try:
        toks = tokenize(src)
    except ValueError as e:
        return [str(e)]
    problems, stack, brackets = [], [], []
    prev = None
    for kind, text, line in toks:
        if kind == "word":
            if text == "function":
                stack.append(("function", line))
            elif text == "do":
                stack.append(("do", line))
            elif text == "repeat":
                stack.append(("repeat", line))
            elif text == "if":
                if prev not in OPEN_EXPR_PREV:  # statement `if`; an `if` expression has no `end`
                    stack.append(("if", line))
            elif text == "end":
                if not stack or stack[-1][0] == "repeat":
                    problems.append(f"line {line}: `end` with nothing to close")
                else:
                    stack.pop()
            elif text == "until":
                if not stack or stack[-1][0] != "repeat":
                    problems.append(f"line {line}: `until` without `repeat`")
                else:
                    stack.pop()
        elif kind == "sym":
            if text in "([{":
                brackets.append((text, line))
            elif text in PAIRS:
                if not brackets or brackets[-1][0] != PAIRS[text]:
                    problems.append(f"line {line}: unmatched `{text}`")
                else:
                    brackets.pop()
        prev = text if kind in ("word", "sym") else "<v>"
        if kind == "word" and text not in ("return", "and", "or", "not", "in", "else"):
            prev = "<v>"
    for name, line in stack:
        problems.append(f"line {line}: `{name}` is never closed")
    for b, line in brackets:
        problems.append(f"line {line}: `{b}` is never closed")
    return problems


def real_check(path):
    exe = shutil.which("luau-analyze")
    if not exe:
        return None
    r = subprocess.run([exe, path], capture_output=True, text=True, timeout=60)
    return [l for l in (r.stdout + r.stderr).splitlines() if "SyntaxError" in l]


def files_in(args):
    out = []
    for a in args:
        if os.path.isdir(a):
            for d, _, fs in os.walk(a):
                out += [os.path.join(d, f) for f in sorted(fs) if f.endswith((".lua", ".luau"))]
        else:
            out.append(a)
    return out


def self_test():
    good = 'local x = if a then 1 else 2\nfor i=1,3 do print(`v {i}`) end\nrepeat x += 1 until x > 3\nif a then\nelseif b then\nelse\nend\n-- end\nlocal s = "end"\n'
    bad = ["function f()\n  if x then\n  print(1)\nend\n", "local t = {1,2\n", "end\n", 'local s = "abc\n', "repeat x() end\n"]
    assert lite_check(good) == [], lite_check(good)
    for b in bad:
        assert lite_check(b), b
    print("self-test OK: lite checker accepts the good sample and flags %d broken samples" % len(bad))


def main(argv):
    if argv in (["-h"], ["--help"]):
        print(__doc__)
        return 0
    if argv == ["--self-test"]:
        return self_test() or 0
    if not argv:
        print(__doc__)
        return 2
    files = files_in(argv)
    engine = "luau-analyze (real parser)" if shutil.which("luau-analyze") else "LITE heuristic (no luau-analyze on PATH; not a compiler)"
    bad = 0
    for f in files:
        try:
            src = open(f, encoding="utf-8").read()
        except OSError as e:
            print(f"{f}: cannot read: {e}")
            bad += 1
            continue
        probs = real_check(f)
        if probs is None:
            probs = lite_check(src)
        if probs:
            bad += 1
            print(f"FAIL {f}")
            for p in probs[:8]:
                print("     " + p)
    print(f"{len(files)} file(s) checked with {engine}: {bad} with problems")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
