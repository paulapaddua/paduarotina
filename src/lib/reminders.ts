import { useEffect } from 'react'
import { addDays, minutesOf, nowTime, today } from './date'
import { expandTasks } from './logic'
import { toast, useStore } from './store'

const KEY = 'projeto-2027-lembretes'
async function notify(title: string, body: string) {
  toast(`${title}: ${body}`)
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const reg = await navigator.serviceWorker?.getRegistration()
  if (reg) await reg.showNotification(title, { body, icon: '/icon.svg' })
  else new Notification(title, { body, icon: '/icon.svg' })
}
/** Verifica lembretes enquanto o app está aberto (em primeiro ou segundo plano). */
export function useReminders() {
  useEffect(() => {
    const check = () => {
      const { data, status } = useStore.getState()
      if (status !== 'ready') return
      const day = today(), now = minutesOf(nowTime())
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { day?: string; keys?: string[] }
      const keys = saved.day === day ? saved.keys ?? [] : []
      for (const o of expandTasks(data.tasks, data.task_occurrences, day, addDays(day, 1))) {
        if (o.done || !o.start || o.task.reminder_minutes == null) continue
        const start = minutesOf(o.start) + (o.date === day ? 0 : 1440), k = `${o.key}@${o.date}T${o.start}`
        if (now < start - o.task.reminder_minutes || now > start || keys.includes(k)) continue
        keys.push(k)
        localStorage.setItem(KEY, JSON.stringify({ day, keys }))
        notify(o.task.title, start === now ? 'começa agora' : `começa às ${o.start}`).catch(() => {})
      }
    }
    check()
    const t = setInterval(check, 15_000)
    return () => clearInterval(t)
  }, [])
}
