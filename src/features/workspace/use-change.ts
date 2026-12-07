import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

export function useChange() {
  const cache = useQueryClient()
  const mutation = useMutation({
    mutationFn: async ({ operation, keys }: { operation: () => Promise<unknown>; keys: string[] }) => {
      const result = await operation()
      const refresh = new Set([...keys, 'activity', 'workspace-search'])
      await Promise.all(Array.from(refresh, (key) => cache.invalidateQueries({ queryKey: [key] })))
      return result
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo realizar el cambio.'),
  })

  return {
    busy: mutation.isPending,
    run: (operation: () => Promise<unknown>, keys: string[]) => mutation.mutateAsync({ operation, keys }),
    act: (operation: () => Promise<unknown>, keys: string[]) => mutation.mutate({ operation, keys }),
  }
}
