<?php

namespace Ledningssystemet\Ledningssystemet\Support\Hooks;

class HookRegistry
{
    /**
     * @var array<string, array<string, array<int, array{priority: int, sequence: int, callback: callable}>>>
     */
    protected array $hooks = [];

    protected int $sequence = 0;

    public function before(string $name, callable $callback, int $priority = 1000): void
    {
        $this->register($name, 'before', $callback, $priority);
    }

    public function after(string $name, callable $callback, int $priority = 1000): void
    {
        $this->register($name, 'after', $callback, $priority);
    }

    public function register(string $name, string $phase, callable $callback, int $priority = 1000): void
    {
        $this->assertValidPhase($phase);

        $this->hooks[$name][$phase][] = [
            'priority' => $priority,
            'sequence' => $this->sequence++,
            'callback' => $callback,
        ];
    }

    public function run(string $name, string $phase, mixed ...$arguments): mixed
    {
        $this->assertValidPhase($phase);

        $hooks = $this->hooks[$name][$phase] ?? [];
        usort($hooks, static fn (array $first, array $second): int => ($first['priority'] <=> $second['priority'])
            ?: ($first['sequence'] <=> $second['sequence'])
        );

        $result = null;
        if ($phase === 'after') {
            $result = array_shift($arguments);
        }

        foreach ($hooks as $hook) {
            $hookArguments = $phase === 'after'
                ? [$result, ...$arguments]
                : $arguments;
            $hookResult = $hook['callback'](...$hookArguments);

            if ($phase === 'after') {
                $result = $hookResult;
            }
        }

        return $result;
    }

    public function around(string $name, callable $callback, mixed ...$arguments): mixed
    {
        $this->run($name, 'before', ...$arguments);

        $result = $callback();

        return $this->run($name, 'after', $result, ...$arguments);
    }

    protected function assertValidPhase(string $phase): void
    {
        if (! in_array($phase, ['before', 'after'], true)) {
            throw new \InvalidArgumentException("Invalid hook phase [{$phase}]. Expected [before] or [after].");
        }
    }
}
