import { PrismaAdapter } from '@next-auth/prisma-adapter'
import GoogleProvider from 'next-auth/providers/google'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'

const adapter = PrismaAdapter(prisma)

export const authOptions = {
  adapter,

  providers: [
    // ── Google OAuth (customers) ──────────────────────────────────────────
    GoogleProvider({
      clientId: process.env.AUTH_GOOGLE_ID || '',
      clientSecret: process.env.AUTH_GOOGLE_SECRET || '',
      allowDangerousEmailAccountLinking: true,
    }),

    // ── Email + Password (staff / admin & demo customers) ─────────────────
    CredentialsProvider({
      id: 'credentials',
      name: 'Email & Password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const normalizedEmail = credentials.email.toLowerCase().trim()
        const rawPassword = String(credentials.password)

        let user = await prisma.user.findUnique({
          where: { email: normalizedEmail },
          include: { customerProfile: true },
        })

        // 1. Auto-provision demo admin (vijay@gmail.com / vijay@2004) if not yet seeded
        if (
          !user &&
          normalizedEmail === 'vijay@gmail.com' &&
          rawPassword === 'vijay@2004'
        ) {
          const passwordHash = await bcrypt.hash('vijay@2004', 12)
          user = await prisma.user.create({
            data: {
              name: 'Vijay (Admin)',
              email: 'vijay@gmail.com',
              passwordHash,
              role: 'SUPER_ADMIN',
              isActive: true,
            },
            include: { customerProfile: true },
          })
        }

        // 2. Auto-provision or upgrade demo customer (sheshan@gmail.com / Sheshan@2004)
        const DEMO_CUSTOMERS = {
          'sheshan@gmail.com': {
            name: 'Sheshan',
            phone: '6351457958',
            passwords: ['Sheshan@2004', 'sheshan@2004'],
          },
          'rahul@gmail.com': {
            name: 'Rahul Patel',
            phone: '9876543211',
            passwords: ['Rahul@2004', 'rahul@2004'],
          },
          'aryan@gmail.com': {
            name: 'Aryan Shah',
            phone: '9876543212',
            passwords: ['Aryan@2004', 'aryan@2004'],
          },
        }

        const demoSpec = DEMO_CUSTOMERS[normalizedEmail]
        if (demoSpec && demoSpec.passwords.includes(rawPassword)) {
          const passwordHash = await bcrypt.hash(demoSpec.passwords[0], 12)
          if (!user) {
            // Check if a CustomerProfile already exists with this phone number
            const existingProfileByPhone = await prisma.customerProfile.findFirst({
              where: { phone: demoSpec.phone },
              include: { user: true },
            })

            if (existingProfileByPhone?.user) {
              user = await prisma.user.update({
                where: { id: existingProfileByPhone.user.id },
                data: {
                  email: normalizedEmail,
                  name: existingProfileByPhone.user.name || demoSpec.name,
                  passwordHash,
                  isActive: true,
                },
                include: { customerProfile: true },
              })
            } else {
              user = await prisma.user.create({
                data: {
                  name: demoSpec.name,
                  email: normalizedEmail,
                  passwordHash,
                  role: 'CUSTOMER',
                  isActive: true,
                  customerProfile: {
                    create: {
                      phone: demoSpec.phone,
                      phoneVerified: true,
                      membershipTier: 'GOLD',
                    },
                  },
                },
                include: { customerProfile: true },
              })
            }
          } else if (!user.passwordHash) {
            // Existing walk-in user without a passwordHash -> set passwordHash so they can log in
            user = await prisma.user.update({
              where: { id: user.id },
              data: { passwordHash, isActive: true },
              include: { customerProfile: true },
            })
          }

          if (user && !user.customerProfile) {
            await prisma.customerProfile.create({
              data: {
                userId: user.id,
                phone: demoSpec.phone,
                phoneVerified: true,
              },
            })
          }
        }

        if (!user || !user.passwordHash) return null
        if (!user.isActive) return null

        const isValid =
          (demoSpec && demoSpec.passwords.includes(rawPassword)) ||
          (await bcrypt.compare(rawPassword, user.passwordHash))
        if (!isValid) return null

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
        }
      },
    }),
  ],

  // ── Persistent JWT sessions (stays logged in until user signs out, zero DB hit per request) ──
  session: {
    strategy: 'jwt',
    maxAge: 365 * 24 * 60 * 60, // 1 year
    updateAge: 24 * 60 * 60,    // refresh cookie daily on activity
  },

  jwt: {
    maxAge: 365 * 24 * 60 * 60, // 1 year
  },

  // ── Pages ─────────────────────────────────────────────────────────────────
  pages: {
    signIn: '/login',
    error: '/login',
  },

  // ── Callbacks ─────────────────────────────────────────────────────────────
  callbacks: {
    /**
     * Called when a user signs in via OAuth or Credentials.
     * Ensures CustomerProfile exists for Google customers.
     */
    async signIn({ user, account }) {
      if (account?.provider === 'google' && user?.email) {
        try {
          const normalizedEmail = user.email.toLowerCase().trim()
          const existingUser = await prisma.user.findUnique({
            where: { email: normalizedEmail },
            include: { customerProfile: true },
          })

          if (existingUser) {
            // Sync Google full name if existing name is generic or a shorter prefix
            const googleName = user.name ? String(user.name).trim() : ''
            const curName = existingUser.name ? String(existingUser.name).trim() : ''
            const isGeneric =
              !curName ||
              curName === 'Customer' ||
              curName === 'Walk-in Player' ||
              curName.startsWith('Client ')
            const isShorterPrefix =
              googleName &&
              curName &&
              googleName.length > curName.length &&
              googleName.toLowerCase().startsWith(curName.toLowerCase())

            if (googleName && (isGeneric || isShorterPrefix)) {
              await prisma.user.update({
                where: { id: existingUser.id },
                data: {
                  name: googleName,
                  ...(user.image && !existingUser.image ? { image: user.image } : {}),
                },
              })
            }

            if (!existingUser.customerProfile) {
              await prisma.customerProfile.create({
                data: { userId: existingUser.id },
              })
            }
          }
        } catch (err) {
          console.error('[auth] signIn callback error:', err)
        }
      }
      return true
    },

    /**
     * Persist user id, role, and customerProfileId inside the JWT once at sign-in
     * so every page/API check avoids hitting the database.
     */
    async jwt({ token, user, trigger, session: updateData }) {
      if (user) {
        token.id = user.id
        token.role = user.role || 'CUSTOMER'
        token.name = user.name
        token.email = user.email

        if ((user.role || 'CUSTOMER') === 'CUSTOMER') {
          try {
            const profile = await prisma.customerProfile.upsert({
              where: { userId: user.id },
              update: {},
              create: { userId: user.id },
              select: {
                id: true,
                phone: true,
                phoneVerified: true,
                membershipTier: true,
              },
            })
            token.customerProfileId = profile?.id ?? null
            token.phone = profile?.phone ?? null
            token.phoneVerified = profile?.phoneVerified ?? false
            token.membershipTier = profile?.membershipTier ?? 'BRONZE'
          } catch (err) {
            console.error('[auth] jwt customerProfile upsert error:', err)
          }
        }
      }

      if (trigger === 'update' && updateData) {
        if (updateData.name !== undefined) token.name = updateData.name
        if (updateData.phone !== undefined) token.phone = updateData.phone
      }

      return token
    },

    /**
     * Attach role and customerProfileId from JWT to session (no DB query).
     */
    async session({ session, token }) {
      if (session?.user && token) {
        session.user.id = token.id || token.sub
        session.user.role = token.role || 'CUSTOMER'
        if (token.name) session.user.name = token.name
        if (token.email) session.user.email = token.email
        session.user.customerProfileId = token.customerProfileId ?? null
        session.user.phone = token.phone ?? null
        session.user.phoneVerified = token.phoneVerified ?? false
        session.user.membershipTier = token.membershipTier ?? 'BRONZE'
      }
      return session
    },
  },

  // ── Events ────────────────────────────────────────────────────────────────
  events: {
    async createUser({ user }) {
      if (!user.role || user.role === 'CUSTOMER') {
        try {
          await prisma.customerProfile.upsert({
            where: { userId: user.id },
            update: {},
            create: { userId: user.id },
          })
        } catch (err) {
          console.error('[auth] createUser CustomerProfile error:', err)
        }
      }
    },
  },

  secret: process.env.NEXTAUTH_SECRET,
  debug: process.env.NODE_ENV === 'development',
}
