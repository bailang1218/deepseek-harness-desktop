/** Filesystem operations shared by desktop and Python runtime staging. */
import { cp, lstat, readdir } from 'node:fs/promises'
import { join, sep } from 'node:path'

/** Copy package files without carrying the source package's dependency tree. */
export async function copyPackageFiles(source: string, destination: string): Promise<void> {
  const nestedNodeModules = join(source, 'node_modules')
  await cp(source, destination, {
    recursive: true,
    dereference: true,
    filter: path => path !== nestedNodeModules && !path.startsWith(nestedNodeModules + sep),
  })
}

/** Return the first symbolic link below a directory, if one exists. */
export async function findRuntimeLink(directory: string): Promise<string | undefined> {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    const metadata = await lstat(path)
    if (metadata.isSymbolicLink()) return path
    if (metadata.isDirectory()) {
      const nested = await findRuntimeLink(path)
      if (nested !== undefined) return nested
    }
  }
  return undefined
}
