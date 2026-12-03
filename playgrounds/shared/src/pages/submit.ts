import type { APIRoute } from 'astro'

export const POST: APIRoute = async ({ locals, request, redirect }) => {
  const form = await request.formData()
  locals.flash.success(String(form.get('text') ?? 'Saved'))
  return redirect('/', 303)
}
