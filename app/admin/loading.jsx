import { Loader2 } from 'lucide-react'

export default function AdminLoading() {
  return (
    <div className="min-h-screen bg-[#080A0A] flex flex-col items-center justify-center gap-3 text-[#F4F1E8]">
      <div className="w-12 h-12 rounded-2xl bg-[#111615] border border-[#B6F36B]/30 flex items-center justify-center shadow-lg shadow-[#B6F36B]/10">
        <Loader2 className="w-6 h-6 text-[#B6F36B] animate-spin" />
      </div>
      <p className="text-xs font-medium tracking-wider uppercase text-[#929B95]">
        Loading Admin Panel...
      </p>
    </div>
  )
}
