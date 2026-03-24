import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

function parseEnv(content) {
  const env = {}
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const separatorIndex = line.indexOf('=')
    if (separatorIndex === -1) continue
    const key = line.slice(0, separatorIndex).trim()
    const value = line.slice(separatorIndex + 1).trim()
    env[key] = value
  }
  return env
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {}
  return parseEnv(fs.readFileSync(filePath, 'utf8'))
}

function loadLocalEnv() {
  return {
    ...loadEnvFile(path.join(rootDir, '.env.example')),
    ...loadEnvFile(path.join(rootDir, '.env.local')),
    ...process.env,
  }
}

export async function ensureSuperAdmin(env) {
  const supabaseUrl = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios.')
  }

  const email = (env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase()
  if (!email) {
    console.error('❌ SUPER_ADMIN_EMAIL env var is required. Aborting.')
    process.exit(1)
  }
  const password = env.SUPER_ADMIN_PASSWORD
  if (!password) {
    console.error('❌ SUPER_ADMIN_PASSWORD env var is required. Aborting.')
    process.exit(1)
  }
  const name = env.SUPER_ADMIN_NAME || 'SUPER ADMIN'

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  const { data: usersData, error: listUsersError } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  })

  if (listUsersError) {
    throw new Error(`Não foi possível listar usuários: ${listUsersError.message}`)
  }

  let superAdminUser = usersData.users.find((user) => user.email?.toLowerCase() === email)

  if (!superAdminUser) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        name,
        is_super_admin: true,
      },
    })

    if (error || !data.user) {
      throw new Error(`Não foi possível criar o SUPER ADMIN: ${error?.message || 'erro desconhecido'}`)
    }

    superAdminUser = data.user
  } else {
    const { error } = await supabase.auth.admin.updateUserById(superAdminUser.id, {
      email,
      password,
      email_confirm: true,
      user_metadata: {
        ...(superAdminUser.user_metadata ?? {}),
        name,
        is_super_admin: true,
      },
    })

    if (error) {
      throw new Error(`Não foi possível atualizar o SUPER ADMIN: ${error.message}`)
    }
  }

  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      id: superAdminUser.id,
      email,
      name,
      role: 'admin',
      admin_role: 'admin',
      is_active: true,
    },
    { onConflict: 'id' },
  )

  if (profileError) {
    throw new Error(`Não foi possível sincronizar o perfil do SUPER ADMIN: ${profileError.message}`)
  }

  const { error: rpcError } = await supabase.rpc('sync_super_admin_workspace_memberships')
  if (rpcError) {
    const { data: workspaces, error: workspacesError } = await supabase
      .from('workspaces')
      .select('id')

    if (workspacesError) {
      throw new Error(`Não foi possível sincronizar workspaces do SUPER ADMIN: ${workspacesError.message}`)
    }

    if ((workspaces ?? []).length > 0) {
      const memberships = workspaces.map((workspace) => ({
        workspace_id: workspace.id,
        user_id: superAdminUser.id,
        role: 'owner',
        is_active: true,
        invited_by: superAdminUser.id,
      }))

      const { error: membershipError } = await supabase
        .from('workspace_members')
        .upsert(memberships, { onConflict: 'workspace_id,user_id' })

      if (membershipError) {
        throw new Error(`Não foi possível vincular o SUPER ADMIN aos workspaces: ${membershipError.message}`)
      }
    }
  }

  return {
    id: superAdminUser.id,
    email,
    password,
    name,
  }
}

async function main() {
  const superAdmin = await ensureSuperAdmin(loadLocalEnv())
  console.log(`SUPER ADMIN pronto: ${superAdmin.email}`)
}

if (process.argv[1] === __filename) {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}
