import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/shadcn/chart';
import { cn } from '@/lib/utils';
import _ from 'lodash';
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from 'recharts';

import { formatNumberWithCommas } from '@/lib/numbers';
import { type LabelFormatter } from 'recharts/types/component/Label';

export interface BarChartProps {
  chartData: unknown[];
  chartConfig: ChartConfig;
  className?: string;
}

function BarChartComponent({ chartData, chartConfig, className }: BarChartProps) {
  // With more than 2 bars, vertical bars crowd their x-axis labels (recharts drops some).
  // Switch to a horizontal layout so labels sit on the Y axis with room to read in full.
  const isHorizontal = chartData.length > 2;
  const longestLabel = Math.max(0, ...chartData.map((item) => String((item as { key?: unknown })?.key ?? '').length));
  const labelFontSize =
    chartData.length > 13
      ? 8
      : chartData.length > 8
        ? 11
        : 12;
  const valueFormatter = ((value: number) => formatNumberWithCommas(_.round(Number(value), 2))) as LabelFormatter;

  const tooltip = (
    <ChartTooltip
      cursor={false}
      content={
        <ChartTooltipContent
          formatter={(value) => {
            return (
              <span style={{ color: 'var(--color-data)' }}>{formatNumberWithCommas(_.round(Number(value), 2))}</span>
            );
          }}
        />
      }
    />
  );

  if (isHorizontal) {
    // Reserve horizontal space for the Y-axis labels
    const yAxisWidth = Math.min(200, Math.max(60, Math.round(longestLabel * 7)));

    return (
      <ChartContainer className={cn('aspect-auto h-full w-full', className)} config={chartConfig}>
        <BarChart
          accessibilityLayer
          layout="vertical"
          data={chartData}
          margin={{
            right: 40
          }}>
          <CartesianGrid horizontal={false} />
          <XAxis type="number" hide />
          <YAxis dataKey="key" type="category" tickLine={false} fontSize={labelFontSize} tickMargin={10} axisLine={false} width={yAxisWidth} />
          {tooltip}
          <Bar dataKey="data" fill="var(--color-data)" radius={8}>
            <LabelList
              position="right"
              offset={12}
              className="fill-foreground"
              fontSize={labelFontSize}
              formatter={valueFormatter}
            />
          </Bar>
        </BarChart>
      </ChartContainer>
    );
  }

  return (
    <ChartContainer className={cn('w-full', className)} config={chartConfig}>
      <BarChart
        accessibilityLayer
        data={chartData}
        margin={{
          top: 40
        }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="key" tickLine={false} tickMargin={10} axisLine={false} interval={0} />
        {tooltip}
        <Bar dataKey="data" fill="var(--color-data)" radius={8}>
          <LabelList
            position="top"
            offset={12}
            className="fill-foreground"
            fontSize={12}
            formatter={valueFormatter}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

export { BarChartComponent as BarChart };
