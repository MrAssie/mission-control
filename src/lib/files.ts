import { promises as fs } from "fs";
import path from "path";
import { workspaceFilesDir } from "./constants";
import type { FileEntry } from "./types";

/**
 * Validate that a resolved path stays within the files directory.
 * Returns the absolute path or throws if traversal detected.
 */
function safePath(workspacePath: string, relativePath: string): string {
  const filesRoot = workspaceFilesDir(workspacePath);
  // Strip leading slash so path.resolve treats it as relative
  const cleaned = relativePath.replace(/^\/+/, "");
  const resolved = path.resolve(filesRoot, cleaned);
  if (!resolved.startsWith(filesRoot)) {
    throw new Error("Path traversal detected");
  }
  return resolved;
}

export async function listDirectory(
  workspacePath: string,
  relativePath: string = "/"
): Promise<FileEntry[]> {
  const dirPath = safePath(workspacePath, relativePath);

  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    const results: FileEntry[] = [];

    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;

      const entryRelPath = path.join(relativePath, entry.name);
      const fullPath = path.join(dirPath, entry.name);

      try {
        const stat = await fs.stat(fullPath);
        results.push({
          name: entry.name,
          path: entryRelPath,
          type: entry.isDirectory() ? "directory" : "file",
          size: entry.isFile() ? stat.size : undefined,
          modified: stat.mtimeMs,
          extension: entry.isFile()
            ? path.extname(entry.name).slice(1).toLowerCase() || undefined
            : undefined,
        });
      } catch {
        // Skip entries we can't stat
      }
    }

    // Directories first, then files, both alphabetical
    results.sort((a, b) => {
      if (a.type !== b.type) return a.type === "directory" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    return results;
  } catch {
    return [];
  }
}

export async function getFileInfo(
  workspacePath: string,
  relativePath: string
): Promise<FileEntry | null> {
  const fullPath = safePath(workspacePath, relativePath);

  try {
    const stat = await fs.stat(fullPath);
    const name = path.basename(fullPath);
    return {
      name,
      path: relativePath,
      type: stat.isDirectory() ? "directory" : "file",
      size: stat.isFile() ? stat.size : undefined,
      modified: stat.mtimeMs,
      extension: stat.isFile()
        ? path.extname(name).slice(1).toLowerCase() || undefined
        : undefined,
    };
  } catch {
    return null;
  }
}

export async function deleteFile(
  workspacePath: string,
  relativePath: string
): Promise<boolean> {
  const fullPath = safePath(workspacePath, relativePath);

  try {
    const stat = await fs.stat(fullPath);
    if (stat.isDirectory()) {
      await fs.rmdir(fullPath); // Only removes empty directories
    } else {
      await fs.unlink(fullPath);
    }
    return true;
  } catch {
    return false;
  }
}

export async function renameFile(
  workspacePath: string,
  oldPath: string,
  newPath: string
): Promise<boolean> {
  const fullOld = safePath(workspacePath, oldPath);
  const fullNew = safePath(workspacePath, newPath);

  try {
    // Ensure target directory exists
    await fs.mkdir(path.dirname(fullNew), { recursive: true });
    await fs.rename(fullOld, fullNew);
    return true;
  } catch {
    return false;
  }
}

export async function createDirectory(
  workspacePath: string,
  relativePath: string
): Promise<boolean> {
  const fullPath = safePath(workspacePath, relativePath);

  try {
    await fs.mkdir(fullPath, { recursive: true });
    return true;
  } catch {
    return false;
  }
}

export async function writeFile(
  workspacePath: string,
  relativePath: string,
  data: Buffer
): Promise<boolean> {
  const fullPath = safePath(workspacePath, relativePath);

  try {
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, data);
    return true;
  } catch {
    return false;
  }
}

export function getAbsoluteFilePath(
  workspacePath: string,
  relativePath: string
): string {
  return safePath(workspacePath, relativePath);
}
