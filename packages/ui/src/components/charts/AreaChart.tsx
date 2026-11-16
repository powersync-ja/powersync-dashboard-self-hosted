import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/shadcn/chart';
import { formatNumberWithCommas } from '@/lib/numbers';
import { cn } from '@/lib/utils';
import _ from 'lodash';
import { Area, AreaChart, CartesianGrid, Label, XAxis, YAxis } from 'recharts';

export type AreaChartConfig =
  | ChartConfig
  | {
      yAxisLabel?: string;
      yAxisUnit?: string;
      showYAxis?: boolean;
      /** Formats axis ticks and tooltip values; output should include the unit (e.g. "40 GB") */
      valueFormatter?: (value: number) => string;
    };

export interface AreaChartProps {
  chartData: unknown[];
  chartConfig: AreaChartConfig;
  dateFormatter?: (date: string) => string;

  className?: string;
}

const AreaChartComponent = ({
  chartData,
  chartConfig,
  className,
  dateFormatter = (date: string) => date
}: AreaChartProps) => {
  const { showYAxis = true, valueFormatter } = chartConfig as Exclude<AreaChartConfig, ChartConfig>;
  return (
    <ChartContainer config={chartConfig as ChartConfig} className={cn('min-h-[200px] w-full', className)}>
      <AreaChart data={chartData} margin={{ left: 20, right: 0, top: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="fillData" x1="0" y1="0" x2="1" y2="0">
            <stop offset="5%" stopColor="var(--color-data)" stopOpacity={0.8} />
            <stop offset="95%" stopColor="var(--color-data)" stopOpacity={0.1} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={true} />
        <XAxis
          dataKey="date"
          tickLine={true}
          axisLine={true}
          tickMargin={8}
          minTickGap={32}
          tickFormatter={(value) => {
            return dateFormatter(value);
          }}
        />
        {showYAxis && (
          <YAxis
            tickLine={true}
            axisLine={true}
            tickMargin={8}
            fontSize={10}
            tickFormatter={(value) => {
              return valueFormatter ? valueFormatter(Number(value)) : value.toLocaleString();
            }}>
            <Label
              fontSize={12}
              dx={-20} // Negative values move it left
              angle={270}
              position="insideLeft"
              style={{ textAnchor: 'middle' }} // Center vertically so long labels don't clip at the top
              value={chartConfig.yAxisLabel as string}
            />
          </YAxis>
        )}
        <ChartTooltip
          cursor={true}
          content={
            <ChartTooltipContent
              hideIndicator
              label="label"
              labelFormatter={(value) => {
                return dateFormatter(value);
              }}
              formatter={(value) => {
                return (
                  <span style={{ color: 'var(--color-data)' }}>
                    {valueFormatter
                      ? valueFormatter(Number(value))
                      : `${formatNumberWithCommas(_.round(Number(value), 2))} ${(chartConfig.yAxisUnit as string) ?? ''}`.trim()}
                  </span>
                );
              }}
            />
          }
        />

        <Area dataKey="data" type="monotone" fill="url(#fillData)" stroke="var(--color-data)" strokeWidth={2} />
      </AreaChart>
    </ChartContainer>
  );
};

export { AreaChartComponent as AreaChart };
